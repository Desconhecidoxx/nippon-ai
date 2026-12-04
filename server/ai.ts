import type { AiClient } from './ai-types.ts';
import type { AppEnv } from './env.ts';
import { createGeminiClient } from './gemini.ts';
import { createGroqClient } from './groq.ts';

export type { AiClient, ChatTurn, GenerateOptions } from './ai-types.ts';

/** Builds the client for the provider chosen in .env (AI_PROVIDER). */
export function createAiClient(env: AppEnv): AiClient {
  return env.aiProvider === 'gemini' ? createGeminiClient(env) : createGroqClient(env);
}

/** Name of the .env variable that holds the active provider's key. */
export const keyVarFor = (client: AiClient): string => (client.provider === 'gemini' ? 'GEMINI_API_KEY' : 'GROQ_API_KEY');
