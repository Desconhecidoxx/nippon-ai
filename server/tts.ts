import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { GEMINI_VOICE_IDS } from '../content/voices.ts';
import type { AppEnv } from './env.ts';
import { HttpError, currentUser, ok, parseBody, rateLimit, route } from './http.ts';
import { type AudioType, type TtsEngine, type TtsRequest, createAzureTtsEngine, createGeminiTtsEngine } from './tts-engines.ts';

export { buildSsml, geminiStyle, type TtsRequest } from './tts-engines.ts';

/**
 * The app's own natural voice, generated on the server (Gemini TTS by
 * default, Azure AI Speech as an alternative). Every clip is cached on disk,
 * so a kana or a phrase is synthesized only once — this also keeps the
 * Gemini free quota for new text.
 */

export const MAX_TTS_CHARS = 1000;

export interface TtsClip {
  audio: Buffer;
  type: AudioType;
}

export interface TtsService {
  readonly configured: boolean;
  readonly provider: 'gemini' | 'azure';
  /** Azure voices, or the default Gemini voice. */
  readonly voiceInfo: { ja: string; pt: string } | { default: string };
  synthesize(req: TtsRequest): Promise<TtsClip>;
}

const EXTENSION: Record<AudioType, string> = { 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };

export function createTtsService(env: AppEnv, fetchImpl: typeof fetch = fetch, cacheDir = path.join(path.dirname(env.databasePath), 'tts-cache')): TtsService {
  const engine: TtsEngine = env.ttsProvider === 'gemini' ? createGeminiTtsEngine(env, fetchImpl) : createAzureTtsEngine(env, fetchImpl);
  const inFlight = new Map<string, Promise<Buffer>>();

  async function synthesize(req: TtsRequest): Promise<TtsClip> {
    if (!engine.configured) {
      const keyVar = engine.provider === 'gemini' ? 'GEMINI_API_KEY' : 'AZURE_SPEECH_KEY';
      throw new HttpError(503, `A voz do app não está configurada (${keyVar}).`, 'tts_not_configured');
    }
    const key = engine.cacheKey(req);
    if (!key) throw new HttpError(400, 'Nada para ler.', 'tts_empty_text');
    const hash = createHash('sha256').update(key).digest('hex');
    const file = path.join(cacheDir, `${hash}.${EXTENSION[engine.audioType]}`);
    const clip = (audio: Buffer): TtsClip => ({ audio, type: engine.audioType });
    try {
      return clip(await fs.promises.readFile(file));
    } catch {
      /* not cached yet */
    }
    const pending = inFlight.get(hash);
    if (pending) return clip(await pending);
    const job = (async () => {
      const audio = await engine.fetchAudio(req);
      if (audio.length === 0) throw new HttpError(502, 'O serviço de voz devolveu um áudio vazio.', 'tts_empty');
      await fs.promises.mkdir(cacheDir, { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await fs.promises.writeFile(tmp, audio);
      await fs.promises.rename(tmp, file);
      return audio;
    })().finally(() => inFlight.delete(hash));
    inFlight.set(hash, job);
    return clip(await job);
  }

  const voiceInfo = engine.provider === 'gemini' ? { default: env.ttsVoice } : { ja: env.ttsVoiceJa, pt: env.ttsVoicePt };
  return { configured: engine.configured, provider: engine.provider, voiceInfo, synthesize };
}

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(MAX_TTS_CHARS),
  lang: z.enum(['auto', 'ja-JP']).default('auto'),
  rate: z.number().min(0.5).max(1.5).default(0.9),
  /** Lets Settings preview a voice before saving it. */
  voice: z.enum(GEMINI_VOICE_IDS).optional(),
});

export function ttsRouter(tts: TtsService): Router {
  const router = Router();
  router.get('/status', route((req, res) => {
    currentUser(req);
    ok(res, { configured: tts.configured, provider: tts.provider, voices: tts.voiceInfo });
  }));
  router.post('/', rateLimit({ windowMs: 60_000, max: 150, name: 'tts' }), route(async (req, res) => {
    const user = currentUser(req);
    const input = parseBody(ttsSchema, req.body);
    const voice = tts.provider === 'gemini' ? (input.voice ?? user.voice_name ?? undefined) : undefined;
    const { audio, type } = await tts.synthesize({ text: input.text, lang: input.lang, rate: Math.round(input.rate * 20) / 20, voice });
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, max-age=604800');
    res.send(audio);
  }));
  return router;
}
