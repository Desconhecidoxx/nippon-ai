import path from 'node:path';
import type { AiProvider } from './ai-types.ts';
import { DEFAULT_GEMINI_VOICE, isGeminiVoice } from '../content/voices.ts';

export type TtsProvider = 'gemini' | 'azure';

/** Server configuration, read once from the environment (.env). */
export interface AppEnv {
  port: number;
  /** Interface to listen on; 127.0.0.1 behind a reverse proxy (HOST in .env). */
  host: string | undefined;
  isProduction: boolean;
  databasePath: string;
  /** PostgreSQL URL that keeps a copy of the SQLite file (hosts with no disk). */
  databaseUrl: string | null;
  aiProvider: AiProvider;
  groqApiKey: string | null;
  groqModel: string;
  groqFallbackModel: string | null;
  groqBaseUrl: string;
  geminiApiKey: string | null;
  /** Engine of the app's own voice: Gemini TTS or Azure AI Speech. */
  ttsProvider: TtsProvider;
  geminiTtsModel: string;
  geminiTtsFallbackModel: string | null;
  /** Default Gemini voice; each student can pick another in Settings. */
  ttsVoice: string;
  /** Azure AI Speech: natural neural voices generated on the server. */
  azureSpeechKey: string | null;
  azureSpeechRegion: string;
  ttsVoiceJa: string;
  ttsVoicePt: string;
  geminiModel: string;
  geminiFallbackModel: string | null;
  appOrigin: string;
}

function readPort(value: string | undefined): number {
  const port = Number(value ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválida: ${value}`);
  }
  return port;
}

const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

/** AI_PROVIDER wins; otherwise whichever key is set, Groq first. */
function pickProvider(source: NodeJS.ProcessEnv, groqKey: string | undefined, geminiKey: string | undefined): AiProvider {
  const explicit = source.AI_PROVIDER?.trim().toLowerCase();
  if (explicit === 'groq' || explicit === 'gemini') return explicit;
  if (explicit) throw new Error(`AI_PROVIDER inválido: ${explicit} (use groq ou gemini)`);
  if (!groqKey && geminiKey) return 'gemini';
  return 'groq';
}

/** TTS_PROVIDER wins; otherwise Gemini when its key is set (best voices), else Azure. */
function pickTtsProvider(source: NodeJS.ProcessEnv, geminiKey: string | undefined): TtsProvider {
  const explicit = source.TTS_PROVIDER?.trim().toLowerCase();
  if (explicit === 'gemini' || explicit === 'azure') return explicit;
  if (explicit) throw new Error(`TTS_PROVIDER inválido: ${explicit} (use gemini ou azure)`);
  if (geminiKey) return 'gemini';
  return 'azure';
}

function readVoice(value: string | undefined): string {
  const voice = value?.trim();
  if (!voice) return DEFAULT_GEMINI_VOICE;
  const match = voice.charAt(0).toUpperCase() + voice.slice(1).toLowerCase();
  if (!isGeminiVoice(match)) throw new Error(`TTS_VOICE inválida: ${voice} (ex.: Kore, Aoede, Leda)`);
  return match;
}

/** Empty string disables the fallback; unset uses the default. */
const fallback = (value: string | undefined, def: string): string | null => (value === undefined ? def : value.trim() || null);

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const key = source.GEMINI_API_KEY?.trim();
  const groqKey = source.GROQ_API_KEY?.trim();
  return {
    aiProvider: pickProvider(source, groqKey, key),
    groqApiKey: groqKey ? groqKey : null,
    groqModel: source.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
    groqFallbackModel: fallback(source.GROQ_FALLBACK_MODEL, 'openai/gpt-oss-20b'),
    groqBaseUrl: source.GROQ_BASE_URL?.trim() || DEFAULT_GROQ_BASE_URL,
    // In dev, PORT may belong to the Vite server (e.g. set by a preview tool), so the API uses API_PORT.
    host: source.HOST?.trim() || undefined,
    port: readPort(source.NODE_ENV === 'production' ? (source.PORT ?? source.API_PORT) : source.API_PORT),
    isProduction: source.NODE_ENV === 'production',
    databasePath: path.resolve(source.DATABASE_PATH ?? './data/nippon.db'),
    databaseUrl: source.DATABASE_URL?.trim() || null,
    geminiApiKey: key ? key : null,
    ttsProvider: pickTtsProvider(source, key),
    geminiTtsModel: source.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-tts',
    geminiTtsFallbackModel: fallback(source.GEMINI_TTS_FALLBACK_MODEL, 'gemini-3.8-flash-lite-tts'),
    ttsVoice: readVoice(source.TTS_VOICE),
    azureSpeechKey: source.AZURE_SPEECH_KEY?.trim() || null,
    azureSpeechRegion: source.AZURE_SPEECH_REGION?.trim().toLowerCase() || 'eastus',
    ttsVoiceJa: source.TTS_VOICE_JA?.trim() || 'ja-JP-NanamiNeural',
    ttsVoicePt: source.TTS_VOICE_PT?.trim() || 'pt-BR-FranciscaNeural',
    geminiModel: source.GEMINI_MODEL?.trim() || 'gemini-3.6-flash',
    geminiFallbackModel: fallback(source.GEMINI_FALLBACK_MODEL, 'gemini-3.6-flash'),
    appOrigin: source.APP_ORIGIN?.trim() || 'http://localhost:5173',
  };
}
