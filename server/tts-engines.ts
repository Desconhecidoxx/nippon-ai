import { type SpeechSegment, cleanForSpeech, segmentForSpeech } from '../content/speech.ts';
import type { AppEnv } from './env.ts';
import { HttpError } from './http.ts';

/**
 * The engines behind the app's own voice. Each one turns a request into a
 * cache key and, on a cache miss, into audio bytes. The keys stay here on the
 * server; the browser only receives audio.
 */

export interface TtsRequest {
  text: string;
  lang: 'auto' | 'ja-JP';
  /** Speed chosen by the student, 0.5–1.5 (1 = normal). */
  rate: number;
  /** Gemini voice chosen by the student; the engine default when absent. */
  voice?: string;
}

export type AudioType = 'audio/mpeg' | 'audio/wav';

export interface TtsEngine {
  readonly provider: 'gemini' | 'azure';
  readonly configured: boolean;
  readonly audioType: AudioType;
  /** Everything that changes the audio, or null when there is nothing to read. */
  cacheKey(req: TtsRequest): string | null;
  fetchAudio(req: TtsRequest): Promise<Buffer>;
}

const REQUEST_TIMEOUT_MS = 30_000;

async function post(fetchImpl: typeof fetch, url: string, init: RequestInit, label: string): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, method: 'POST', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    const name = (error as Error)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new HttpError(504, 'O serviço de voz demorou demais para responder.', 'tts_timeout');
    }
    console.error(`[tts] ${label} network error:`, error);
    throw new HttpError(502, 'Sem conexão com o serviço de voz.', 'tts_network');
  }
}

/* ───────────────────────────── Gemini TTS ───────────────────────────── */

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/** Reading style for the voice; Gemini has no speed parameter, so speed is described in words. */
export function geminiStyle(req: TtsRequest): string {
  const pace =
    req.rate <= 0.7 ? 'very slowly, with clear pauses between words'
      : req.rate <= 0.95 ? 'slowly and clearly'
        : req.rate >= 1.2 ? 'at a lively, natural pace'
          : 'at a natural pace';
  const language = req.lang === 'ja-JP'
    ? 'This is Japanese: pronounce it like a native speaker from Tokyo.'
    : 'Read Portuguese with a natural Brazilian accent and every Japanese word with native Japanese pronunciation.';
  return `Warm, friendly and calm, like a patient Japanese teacher talking to a student, speaking ${pace}. ${language}`;
}

function geminiError(status: number, detail: string): HttpError {
  if (status === 401 || status === 403 || /api key/i.test(detail)) {
    return new HttpError(503, 'A chave GEMINI_API_KEY está incorreta ou sem acesso à voz. Verifique o arquivo .env.', 'tts_bad_key');
  }
  if (status === 429) return new HttpError(429, 'Limite diário da voz do Gemini atingido. A voz do navegador será usada até a cota renovar.', 'tts_quota');
  if (status === 404) return new HttpError(502, 'O modelo de voz configurado não existe. Verifique GEMINI_TTS_MODEL no .env.', 'tts_model');
  if (status === 400) return new HttpError(502, 'O Gemini recusou o pedido de voz (voz ou texto inválido).', 'tts_voice');
  return new HttpError(502, 'O serviço de voz do Gemini está indisponível no momento.', 'tts_unavailable');
}

/** Errors worth retrying on the reserve model: missing model, quota, overload. */
const tryFallback = (code: string | undefined): boolean => code === 'tts_model' || code === 'tts_quota' || code === 'tts_unavailable' || code === 'tts_timeout';

interface GeminiAudioPart { type?: string; data?: string; mime_type?: string }
interface GeminiReply { steps?: { content?: GeminiAudioPart[] }[] }

export function createGeminiTtsEngine(env: AppEnv, fetchImpl: typeof fetch): TtsEngine {
  const key = env.geminiApiKey;
  const models = [env.geminiTtsModel, env.geminiTtsFallbackModel].filter((m, i, all): m is string => !!m && all.indexOf(m) === i);
  const textOf = (req: TtsRequest) => cleanForSpeech(req.text);
  const voiceOf = (req: TtsRequest) => req.voice ?? env.ttsVoice;

  async function once(model: string, req: TtsRequest): Promise<Buffer> {
    const res = await post(fetchImpl, GEMINI_URL, {
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key ?? '' },
      body: JSON.stringify({
        model,
        input: [{ type: 'user_input', content: [{ type: 'text', text: textOf(req), annotations: [{ type: 'speech_metadata', style: geminiStyle(req) }] }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: voiceOf(req) }] },
      }),
    }, 'Gemini');
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`[tts] Gemini ${model} HTTP ${res.status}: ${detail.slice(0, 200)}`);
      throw geminiError(res.status, detail);
    }
    const reply = (await res.json()) as GeminiReply;
    const part = reply.steps?.flatMap((s) => s.content ?? []).find((c) => c.type === 'audio' && c.data);
    if (!part?.data) throw new HttpError(502, 'O Gemini não devolveu áudio para este texto.', 'tts_empty');
    const audio = Buffer.from(part.data, 'base64');
    if (audio.subarray(0, 4).toString('latin1') !== 'RIFF') {
      throw new HttpError(502, `O Gemini devolveu um formato de áudio inesperado (${part.mime_type ?? '?'}).`, 'tts_format');
    }
    return audio;
  }

  return {
    provider: 'gemini',
    configured: key !== null,
    audioType: 'audio/wav',
    cacheKey(req) {
      const text = textOf(req);
      if (!/[\p{L}\p{N}]/u.test(text)) return null;
      return ['gemini', env.geminiTtsModel, voiceOf(req), geminiStyle(req), text].join('\n');
    },
    async fetchAudio(req) {
      if (!key) throw new HttpError(503, 'A voz do app não está configurada (GEMINI_API_KEY).', 'tts_not_configured');
      let lastError: unknown;
      for (const model of models) {
        try {
          return await once(model, req);
        } catch (error) {
          lastError = error;
          if (!(error instanceof HttpError) || !tryFallback(error.code)) throw error;
        }
      }
      throw lastError;
    },
  };
}

/* ───────────────────────────── Azure AI Speech ───────────────────────────── */

const AZURE_FORMAT = 'audio-24khz-96kbitrate-mono-mp3';
/** Azure region names are lowercase letters and digits; anything else would change the host. */
const REGION_PATTERN = /^[a-z0-9]{2,40}$/;

const escapeXml = (s: string): string =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] ?? c);

/** SSML rate as a relative percentage, e.g. 0.9 → "-10%". */
const ssmlRate = (rate: number): string => {
  const pct = Math.round((rate - 1) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
};

/** Builds SSML that switches between the Japanese and Portuguese voices for mixed text. */
export function buildSsml(req: TtsRequest, voices: { ja: string; pt: string }): string | null {
  const segments: SpeechSegment[] = req.lang === 'ja-JP' ? [{ lang: 'ja-JP', text: req.text.trim() }] : segmentForSpeech(req.text);
  const parts = segments
    .filter((s) => s.text)
    .map((s) => {
      // Portuguese explanations read a little faster than the Japanese being studied.
      const rate = s.lang === 'ja-JP' ? req.rate : Math.min(1.1, req.rate + 0.15);
      const voice = s.lang === 'ja-JP' ? voices.ja : voices.pt;
      return `<voice name="${escapeXml(voice)}"><prosody rate="${ssmlRate(rate)}">${escapeXml(s.text)}</prosody></voice>`;
    });
  if (parts.length === 0) return null;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR">${parts.join('')}</speak>`;
}

function azureError(status: number): HttpError {
  if (status === 401 || status === 403) return new HttpError(503, 'A chave AZURE_SPEECH_KEY (ou a região) está incorreta. Verifique o arquivo .env.', 'tts_bad_key');
  if (status === 429) return new HttpError(429, 'Limite da voz do app atingido. Aguarde alguns instantes.', 'tts_quota');
  if (status === 400) return new HttpError(502, 'A voz configurada não existe. Verifique TTS_VOICE_JA e TTS_VOICE_PT no .env.', 'tts_voice');
  return new HttpError(502, 'O serviço de voz está indisponível no momento.', 'tts_unavailable');
}

export function createAzureTtsEngine(env: AppEnv, fetchImpl: typeof fetch): TtsEngine {
  const key = env.azureSpeechKey;
  const region = env.azureSpeechRegion;
  if (key && !REGION_PATTERN.test(region)) throw new Error(`AZURE_SPEECH_REGION inválida: ${region}`);
  const voices = { ja: env.ttsVoiceJa, pt: env.ttsVoicePt };
  return {
    provider: 'azure',
    configured: key !== null,
    audioType: 'audio/mpeg',
    cacheKey(req) {
      const ssml = buildSsml(req, voices);
      return ssml && `${AZURE_FORMAT}\n${ssml}`;
    },
    async fetchAudio(req) {
      if (!key) throw new HttpError(503, 'A voz do app não está configurada (AZURE_SPEECH_KEY).', 'tts_not_configured');
      const res = await post(fetchImpl, `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': AZURE_FORMAT,
          'User-Agent': 'nippon-ai',
        },
        body: buildSsml(req, voices) ?? '',
      }, 'Azure');
      if (!res.ok) {
        console.error(`[tts] Azure HTTP ${res.status}`);
        throw azureError(res.status);
      }
      return Buffer.from(await res.arrayBuffer());
    },
  };
}
