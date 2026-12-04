import type { ZodTypeAny, z } from 'zod';
import type { AiClient, GenerateOptions } from './ai-types.ts';
import { FIRST_BYTE_TIMEOUT_MS, notConfigured, parseJsonReply, readErrorDetail, readSse, sendWithRetries } from './ai-http.ts';
import type { AppEnv } from './env.ts';
import { HttpError } from './http.ts';

/**
 * Client for Groq's OpenAI-compatible Chat Completions API
 * (default endpoint https://api.groq.com/openai/v1). Server-only: the key
 * is sent as a Bearer token and never reaches the browser.
 */

const LABEL = 'Groq';

/** Converts the OpenAPI-subset schema (uppercase types, `nullable`) to standard JSON Schema. */
export function toJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const out: Record<string, unknown> = {};
  let nullable = false;
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'nullable') nullable = v === true;
    else if (k === 'type' && typeof v === 'string') out.type = v.toLowerCase();
    else if (k === 'properties' && v && typeof v === 'object') {
      out.properties = Object.fromEntries(Object.entries(v).map(([p, s]) => [p, toJsonSchema(s)]));
    } else out[k] = toJsonSchema(v);
  }
  if (nullable && typeof out.type === 'string') out.type = [out.type, 'null'];
  if (out.type === 'object' && out.additionalProperties === undefined) out.additionalProperties = false;
  return out;
}

/** gpt-oss models support json_schema output and a reasoning effort setting. */
const isGptOss = (model: string): boolean => model.startsWith('openai/gpt-oss');

interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

function buildBody(model: string, opts: GenerateOptions, stream: boolean): Record<string, unknown> {
  let system = opts.system;
  const body: Record<string, unknown> = {
    model,
    temperature: 0.7,
    // Reasoning tokens count toward this limit, so leave room beyond the visible answer.
    max_completion_tokens: Math.max(opts.maxOutputTokens ?? 2048, 4096),
    stream,
  };
  if (isGptOss(model)) body.reasoning_effort = 'low';
  if (opts.responseSchema) {
    const schema = toJsonSchema(opts.responseSchema);
    system += `\n\nResponda SOMENTE com um objeto JSON válido que siga este JSON Schema, sem texto fora do JSON:\n${JSON.stringify(schema)}`;
    body.response_format = isGptOss(model)
      ? { type: 'json_schema', json_schema: { name: 'resposta', schema, strict: false } }
      : { type: 'json_object' };
  }
  const messages: ChatMessage[] = [
    { role: 'system', content: system },
    ...opts.turns.map((t): ChatMessage => ({ role: t.role === 'model' ? 'assistant' : 'user', content: t.text })),
  ];
  body.messages = messages;
  return body;
}

async function toHttpError(res: Response): Promise<HttpError> {
  const detail = await readErrorDetail(res);
  console.error(`[groq] HTTP ${res.status}: ${detail}`);
  if (res.status === 401) return new HttpError(503, 'A chave GROQ_API_KEY é inválida. Verifique o arquivo .env.', 'ai_bad_key');
  if (res.status === 403) return new HttpError(503, 'A chave da Groq não tem permissão para este modelo. Verifique o .env.', 'ai_forbidden');
  if (res.status === 404) return new HttpError(503, 'Modelo da Groq não encontrado. Ajuste GROQ_MODEL no .env.', 'ai_model');
  if (res.status === 429) return new HttpError(429, 'Limite gratuito da Groq atingido. Aguarde alguns instantes e tente de novo.', 'ai_quota');
  if (res.status === 413) return new HttpError(413, 'A conversa ficou longa demais para o modelo. Comece uma nova conversa.', 'ai_too_large');
  if (res.status >= 498) return new HttpError(502, 'O serviço da Groq está instável no momento. Tente novamente em instantes.', 'ai_unavailable');
  return new HttpError(502, 'Não foi possível falar com o Sensei agora. Tente novamente.', 'ai_error');
}

interface CompletionResponse { choices?: { message?: { content?: string | null } }[] }
interface CompletionChunk { choices?: { delta?: { content?: string | null } }[]; error?: { message?: string } }

export function createGroqClient(
  env: AppEnv,
  fetchImpl: typeof fetch = fetch,
  timing: { firstByteTimeoutMs?: number } = {},
): AiClient {
  const key = env.groqApiKey;
  const model = env.groqModel;
  const base = env.groqBaseUrl.replace(/\/+$/, '');
  const attempts = [model, model, ...(env.groqFallbackModel && env.groqFallbackModel !== model ? [env.groqFallbackModel] : [])];

  function post(opts: GenerateOptions, stream: boolean, signal?: AbortSignal): Promise<Response> {
    if (!key) throw notConfigured('GROQ_API_KEY');
    return sendWithRetries({
      label: LABEL,
      attempts,
      firstByteTimeoutMs: timing.firstByteTimeoutMs ?? FIRST_BYTE_TIMEOUT_MS,
      send: (modelId, s) => fetchImpl(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(buildBody(modelId, opts, stream)),
        signal: s,
      }),
      toError: toHttpError,
    }, signal);
  }

  async function generateText(opts: GenerateOptions): Promise<string> {
    const res = await post(opts, false);
    const data = (await res.json()) as CompletionResponse;
    const text = (data.choices?.[0]?.message?.content ?? '').trim();
    if (!text) throw new HttpError(502, 'O Sensei retornou uma resposta vazia. Tente novamente.', 'ai_empty');
    return text;
  }

  async function generateJson<S extends ZodTypeAny>(opts: GenerateOptions & { responseSchema: Record<string, unknown> }, schema: S): Promise<z.infer<S>> {
    return parseJsonReply(await generateText({ maxOutputTokens: 8192, ...opts }), schema, 'groq');
  }

  async function stream(opts: GenerateOptions, onDelta: (text: string) => void, signal?: AbortSignal): Promise<string> {
    const res = await post(opts, true, signal);
    let full = '';
    await readSse(res, LABEL, (payload) => {
      const chunk = JSON.parse(payload) as CompletionChunk;
      if (chunk.error) throw new HttpError(502, 'O serviço da Groq interrompeu a resposta. Tente novamente.', 'ai_unavailable');
      const delta = chunk.choices?.[0]?.delta?.content;
      if (delta) {
        full += delta;
        onDelta(delta);
      }
    });
    if (!full.trim()) throw new HttpError(502, 'O Sensei retornou uma resposta vazia. Tente novamente.', 'ai_empty');
    return full;
  }

  return { provider: 'groq', configured: key !== null, model, generateText, generateJson, stream };
}
