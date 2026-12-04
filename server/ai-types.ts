import type { ZodTypeAny, z } from 'zod';

/** Provider-neutral contract used by the Sensei, lessons and plan routes. */

export type AiProvider = 'groq' | 'gemini';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface GenerateOptions {
  system: string;
  turns: ChatTurn[];
  /**
   * JSON schema for structured output, written in the OpenAPI subset
   * (uppercase types: OBJECT, STRING…). Each provider converts it as needed.
   */
  responseSchema?: Record<string, unknown>;
  maxOutputTokens?: number;
}

export interface AiClient {
  readonly provider: AiProvider;
  readonly configured: boolean;
  readonly model: string;
  generateText(opts: GenerateOptions): Promise<string>;
  generateJson<S extends ZodTypeAny>(opts: GenerateOptions & { responseSchema: Record<string, unknown> }, schema: S): Promise<z.infer<S>>;
  stream(opts: GenerateOptions, onDelta: (text: string) => void, signal?: AbortSignal): Promise<string>;
}
