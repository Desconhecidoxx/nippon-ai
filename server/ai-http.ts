import type { ZodTypeAny, z } from 'zod';
import { HttpError } from './http.ts';

/**
 * Transport shared by the AI providers: per-request timeouts, retry on
 * overload, fallback model, SSE parsing and JSON validation.
 */

export const REQUEST_TIMEOUT_MS = 90_000;
/** How long to wait for the first byte from a model that has a fallback before trying the fallback. */
export const FIRST_BYTE_TIMEOUT_MS = 40_000;
const RETRY_DELAY_MS = 1_200;
/** Statuses that mean "overloaded, try again" (498 is Groq's capacity error). */
const RETRYABLE = new Set([498, 500, 502, 503]);

export function networkError(error: unknown, label: string): HttpError {
  if (error instanceof HttpError) return error;
  // fetch rejects with the signal's reason: TimeoutError for our timers, AbortError for a client cancel.
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return new HttpError(504, 'O Sensei demorou demais para responder. Tente novamente.', 'ai_timeout');
  }
  console.error(`[${label}] network error:`, error);
  return new HttpError(502, `Sem conexão com a API ${label}. Verifique sua internet.`, 'ai_network');
}

export async function readErrorDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } | string };
    return typeof body.error === 'string' ? body.error : body.error?.message ?? '';
  } catch {
    return '';
  }
}

interface RetryConfig {
  label: string;
  /** Models in order: primary, primary again, then the fallback if any. */
  attempts: string[];
  firstByteTimeoutMs: number;
  send: (model: string, signal: AbortSignal) => Promise<Response>;
  toError: (res: Response) => Promise<HttpError>;
}

async function sendOnce(cfg: RetryConfig, model: string, signal: AbortSignal | undefined, firstByteMs: number): Promise<Response> {
  const firstByte = new AbortController();
  const timer = setTimeout(() => firstByte.abort(new DOMException('AI did not answer in time', 'TimeoutError')), firstByteMs);
  const combined = AbortSignal.any([firstByte.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS), ...(signal ? [signal] : [])]);
  try {
    return await cfg.send(model, combined);
  } catch (error) {
    throw networkError(error, cfg.label);
  } finally {
    clearTimeout(timer);
  }
}

/** Sends with retries: overload → retry once → fallback model; a hung primary goes straight to the fallback. */
export async function sendWithRetries(cfg: RetryConfig, signal?: AbortSignal): Promise<Response> {
  const { attempts } = cfg;
  const fallbackIndex = attempts.length > 2 ? 2 : -1;
  let last: Response | null = null;
  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    if (signal?.aborted) break;
    const hasFallbackAfter = fallbackIndex > i;
    let res: Response;
    try {
      res = await sendOnce(cfg, attempts[i], signal, hasFallbackAfter ? cfg.firstByteTimeoutMs : REQUEST_TIMEOUT_MS);
    } catch (error) {
      if (error instanceof HttpError && error.code === 'ai_timeout' && hasFallbackAfter && !signal?.aborted) {
        console.warn(`[${cfg.label}] ${attempts[i]} timed out, trying ${attempts[fallbackIndex]}…`);
        i = fallbackIndex - 1;
        continue;
      }
      throw error;
    }
    if (res.ok) return res;
    last = res;
    if (!RETRYABLE.has(res.status)) break;
    console.warn(`[${cfg.label}] ${attempts[i]} returned ${res.status}, retrying…`);
  }
  if (!last) throw new HttpError(499, 'Requisição cancelada.', 'ai_cancelled');
  throw await cfg.toError(last);
}

/** Reads an SSE body line by line, passing each `data:` payload (except [DONE]) to `onData`. */
export async function readSse(res: Response, label: string, onData: (payload: string) => void): Promise<void> {
  if (!res.body) throw new HttpError(502, 'Resposta vazia da IA.', 'ai_empty');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload && payload !== '[DONE]') onData(payload);
      }
    }
  } catch (error) {
    throw networkError(error, label);
  }
}

/** Parses model text as JSON and validates it, with friendly errors. */
export function parseJsonReply<S extends ZodTypeAny>(text: string, schema: S, label: string): z.infer<S> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new HttpError(502, 'O Sensei gerou um conteúdo em formato inválido. Tente novamente.', 'ai_bad_json');
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    console.error(`[${label}] schema mismatch:`, result.error.issues.slice(0, 3));
    throw new HttpError(502, 'O Sensei gerou um conteúdo incompleto. Tente novamente.', 'ai_bad_shape');
  }
  return result.data;
}

export function notConfigured(envVar: string): HttpError {
  return new HttpError(503, `O Sensei AI ainda não está configurado. Adicione ${envVar} ao arquivo .env e reinicie o servidor.`, 'ai_not_configured');
}
