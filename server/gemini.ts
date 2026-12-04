import type { ZodTypeAny, z } from 'zod';
import type { AiClient, GenerateOptions } from './ai-types.ts';
import { FIRST_BYTE_TIMEOUT_MS, notConfigured, parseJsonReply, readErrorDetail, readSse, sendWithRetries } from './ai-http.ts';
import type { AppEnv } from './env.ts';
import { HttpError } from './http.ts';

/**
 * Client for the Google Gemini REST API (generateContent and
 * streamGenerateContent). Runs only on the server: the key never reaches the browser.
 */

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const LABEL = 'Gemini';

export type { ChatTurn, GenerateOptions } from './ai-types.ts';

function buildBody(opts: GenerateOptions): Record<string, unknown> {
  const generationConfig: Record<string, unknown> = { maxOutputTokens: opts.maxOutputTokens ?? 2048 };
  if (opts.responseSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = opts.responseSchema;
  }
  return {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: opts.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig,
  };
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  promptFeedback?: { blockReason?: string };
}

function extractText(data: GeminiResponse): string {
  if (data.promptFeedback?.blockReason) {
    throw new HttpError(422, 'O Sensei não pôde responder a esta mensagem. Tente reformular.', 'ai_blocked');
  }
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
}

async function toHttpError(res: Response): Promise<HttpError> {
  const detail = await readErrorDetail(res);
  console.error(`[gemini] HTTP ${res.status}: ${detail}`);
  if (res.status === 429) return new HttpError(429, 'Limite gratuito da API Gemini atingido. Aguarde alguns instantes e tente de novo.', 'ai_quota');
  if (res.status === 400 && /api key/i.test(detail)) return new HttpError(503, 'A chave GEMINI_API_KEY é inválida. Verifique o arquivo .env.', 'ai_bad_key');
  if (res.status === 403) return new HttpError(503, 'A chave da API Gemini não tem permissão para este modelo. Verifique o .env.', 'ai_forbidden');
  if (res.status === 404) return new HttpError(503, 'Modelo Gemini não encontrado. Ajuste GEMINI_MODEL no .env.', 'ai_model');
  if (res.status >= 500) return new HttpError(502, 'O serviço Gemini está instável no momento. Tente novamente em instantes.', 'ai_unavailable');
  return new HttpError(502, 'Não foi possível falar com o Sensei agora. Tente novamente.', 'ai_error');
}

export function createGeminiClient(
  env: AppEnv,
  fetchImpl: typeof fetch = fetch,
  timing: { firstByteTimeoutMs?: number } = {},
): AiClient {
  const key = env.geminiApiKey;
  const model = env.geminiModel;
  const attempts = [model, model, ...(env.geminiFallbackModel && env.geminiFallbackModel !== model ? [env.geminiFallbackModel] : [])];

  function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
    if (!key) throw notConfigured('GEMINI_API_KEY');
    return sendWithRetries({
      label: LABEL,
      attempts,
      firstByteTimeoutMs: timing.firstByteTimeoutMs ?? FIRST_BYTE_TIMEOUT_MS,
      send: (modelId, s) => fetchImpl(`${API_BASE}/${encodeURIComponent(modelId)}:${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: s,
      }),
      toError: toHttpError,
    }, signal);
  }

  async function generateText(opts: GenerateOptions): Promise<string> {
    const res = await post('generateContent', buildBody(opts));
    const text = extractText((await res.json()) as GeminiResponse).trim();
    if (!text) throw new HttpError(502, 'O Sensei retornou uma resposta vazia. Tente novamente.', 'ai_empty');
    return text;
  }

  async function generateJson<S extends ZodTypeAny>(opts: GenerateOptions & { responseSchema: Record<string, unknown> }, schema: S): Promise<z.infer<S>> {
    return parseJsonReply(await generateText({ maxOutputTokens: 8192, ...opts }), schema, 'gemini');
  }

  async function stream(opts: GenerateOptions, onDelta: (text: string) => void, signal?: AbortSignal): Promise<string> {
    const res = await post('streamGenerateContent?alt=sse', buildBody(opts), signal);
    let full = '';
    await readSse(res, LABEL, (payload) => {
      const delta = extractText(JSON.parse(payload) as GeminiResponse);
      if (delta) {
        full += delta;
        onDelta(delta);
      }
    });
    if (!full.trim()) throw new HttpError(502, 'O Sensei retornou uma resposta vazia. Tente novamente.', 'ai_empty');
    return full;
  }

  return { provider: 'gemini', configured: key !== null, model, generateText, generateJson, stream };
}
