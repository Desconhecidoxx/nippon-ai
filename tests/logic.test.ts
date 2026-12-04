import { describe, expect, it } from 'vitest';
import { STATIC_LESSONS, ALL_STUBS } from '../content/curriculum.ts';
import { loadEnv } from '../server/env.ts';
import { createGeminiClient } from '../server/gemini.ts';
import { createGroqClient, toJsonSchema } from '../server/groq.ts';
import { buildRulePlan, splitMinutes } from '../server/plan.ts';
import { normalizeTurns, toExercises } from '../server/sensei.ts';
import { applyRating, deserializeCard, newCard, serializeCard } from '../server/srs.ts';
import type { LearnerStats } from '../server/stats.ts';
import { addDays, computeStreak, localDate, parseTzOffset } from '../server/time.ts';
import { buildLessonExercises } from '../src/lib/exercises.ts';
import { isAcceptedAnswer, normalizeAnswer, segmentForSpeech, similarity } from '../src/lib/japanese.ts';
import { z } from 'zod';

const seeded = (seed = 42) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('time helpers', () => {
  it('computes the local date from a tz offset', () => {
    const at = new Date('2026-12-04T01:30:00Z');
    expect(localDate(180, at)).toBe('2026-12-03'); // UTC-3
    expect(localDate(-540, at)).toBe('2026-12-04'); // UTC+9
  });
  it('rejects absurd offsets', () => {
    expect(parseTzOffset('99999')).toBe(0);
    expect(parseTzOffset('abc')).toBe(0);
    expect(parseTzOffset('-180')).toBe(-180);
  });
  it('counts a streak that ends today or yesterday', () => {
    const today = '2026-12-03';
    expect(computeStreak(new Set([today, addDays(today, -1), addDays(today, -2)]), today)).toBe(3);
    expect(computeStreak(new Set([addDays(today, -1), addDays(today, -2)]), today)).toBe(2);
    expect(computeStreak(new Set([addDays(today, -3)]), today)).toBe(0);
  });
});

describe('FSRS scheduling', () => {
  it('grows the interval on success and shrinks it on a lapse', () => {
    const t0 = new Date('2026-12-01T10:00:00Z');
    let card = applyRating(newCard(t0), 3, t0);
    const t1 = new Date(card.due.getTime() + 1000);
    card = applyRating(card, 3, t1);
    const goodInterval = card.due.getTime() - t1.getTime();
    const t2 = new Date(card.due.getTime() + 1000);
    const passed = applyRating(card, 3, t2);
    const failed = applyRating(card, 1, t2);
    expect(passed.due.getTime() - t2.getTime()).toBeGreaterThan(goodInterval);
    expect(failed.due.getTime()).toBeLessThan(passed.due.getTime());
    expect(failed.lapses).toBe(1);
  });
  it('round-trips cards through JSON', () => {
    const card = applyRating(newCard(), 3);
    const back = deserializeCard(serializeCard(card));
    expect(back.due).toBeInstanceOf(Date);
    expect(back.due.getTime()).toBe(card.due.getTime());
  });
});

describe('answer checking', () => {
  it('ignores punctuation, spaces and katakana/hiragana differences', () => {
    expect(normalizeAnswer('ネコ。')).toBe('ねこ');
    expect(isAcceptedAnswer(' たべる ', ['食べる', 'たべる'])).toBe(true);
    expect(isAcceptedAnswer('のむ', ['食べる', 'たべる'])).toBe(false);
    expect(isAcceptedAnswer('', ['x'])).toBe(false);
  });
  it('scores pronunciation similarity', () => {
    expect(similarity('ありがとう', 'ありがとう')).toBe(1);
    expect(similarity('ありがと', 'ありがとう')).toBeGreaterThan(0.75);
    expect(similarity('こんにちは', 'ありがとう')).toBeLessThan(0.3);
  });
  it('splits mixed text into Japanese and Portuguese speech runs', () => {
    const segs = segmentForSpeech('**Muito bem!** こんにちは (konnichiwa) quer dizer olá.');
    expect(segs.map((s) => s.lang)).toEqual(['pt-BR', 'ja-JP', 'pt-BR']);
    expect(segs[1].text).toBe('こんにちは');
    expect(segs.some((s) => s.text.includes('konnichiwa'))).toBe(false);
  });
});

describe('curriculum', () => {
  it('has unique lesson ids and covers all 10 modules and 5 levels', () => {
    const ids = ALL_STUBS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ALL_STUBS.map((s) => s.module)).size).toBe(10);
    expect(new Set(ALL_STUBS.map((s) => s.level)).size).toBe(5);
  });
  it('keeps exercise data consistent in every static lesson', () => {
    for (const lesson of STATIC_LESSONS) {
      expect(lesson.items.length, lesson.id).toBeGreaterThan(0);
      for (const ex of lesson.examples) {
        if (ex.parts) expect(ex.parts.join(''), `${lesson.id}: ${ex.jp}`).toBe(ex.jp);
        if (ex.blank) expect(ex.jp.includes(ex.blank), `${lesson.id}: ${ex.jp}`).toBe(true);
      }
      for (const q of lesson.reading?.questions ?? []) expect(q.answer).toBeLessThan(q.options.length);
    }
  });
  it('builds valid exercises for every static lesson', () => {
    for (const lesson of STATIC_LESSONS) {
      const exercises = buildLessonExercises(lesson, { speech: true, random: seeded() });
      expect(exercises.length, lesson.id).toBeGreaterThanOrEqual(3);
      for (const ex of exercises) {
        if (ex.type === 'choice') {
          expect(ex.options[ex.answer], `${lesson.id}`).toBeDefined();
          expect(new Set(ex.options).size, `${lesson.id}: duplicate options`).toBe(ex.options.length);
        }
        if (ex.type === 'arrange') expect([...ex.parts.join('')].sort().join(''), lesson.id).toBe([...ex.answer].sort().join(''));
      }
    }
  });
  it('falls back to non-speech exercises when recognition is unavailable', () => {
    const pron = STATIC_LESSONS.find((l) => l.module === 'pronuncia')!;
    expect(buildLessonExercises(pron, { speech: false }).some((e) => e.type === 'speak')).toBe(false);
    expect(buildLessonExercises(pron, { speech: true }).every((e) => e.type === 'speak')).toBe(true);
  });
});

describe('study plan', () => {
  it('splits minutes to exactly the goal with a minimum per task', () => {
    const parts = splitMinutes(20, [3, 1.5, 2]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(20);
    expect(Math.min(...parts)).toBeGreaterThanOrEqual(3);
  });
  const baseStats = (over: Partial<LearnerStats>): LearnerStats => ({
    today: '2026-12-03', streak: 0, todaySeconds: 0, todayByActivity: {}, goalMinutes: 30, wordsLearned: 0, kanjiMastered: 0, kanjiSeen: 0,
    kanaLearned: 0, deckSize: 0, dueNow: 0, reviewsToday: 0, lessonsCompleted: 0, level: 'N5', levelProgress: 0, overallProgress: 0,
    modules: [], weakItems: [], recentMistakes: [], history: [], ...over,
  });
  it('starts absolute beginners on hiragana', () => {
    const plan = buildRulePlan(baseStats({}), new Set());
    expect(plan.tasks[0].activity).toBe('hiragana');
    expect(plan.tasks[0].link).toBe('/aula/hiragana-vogais');
    expect(plan.tasks.reduce((s, t) => s + t.minutes, 0)).toBe(30);
  });
  it('puts due reviews first and reinforces weak modules', () => {
    const plan = buildRulePlan(baseStats({
      dueNow: 40, kanaLearned: 80,
      modules: [{ module: 'gramatica', completed: 2, total: 20, accuracy: 50, attempts: 20 }],
    }), new Set());
    expect(plan.tasks[0].activity).toBe('revisao');
    expect(plan.tasks.find((t) => t.activity === 'gramatica')?.reason).toMatch(/abaixo/);
  });
});

describe('Sensei helpers', () => {
  it('normalizes chat turns to alternate and end with the user', () => {
    const turns = normalizeTurns([
      { role: 'model', text: 'oi' }, { role: 'user', text: 'a' }, { role: 'user', text: 'b' }, { role: 'model', text: 'c' },
    ]);
    expect(turns).toEqual([{ role: 'user', text: 'a\n\nb' }]);
  });
  it('drops malformed AI exercises', () => {
    const out = toExercises([
      { kind: 'choice', prompt: 'p', options: ['a', 'b'], answer: 5, explanation: '' },
      { kind: 'arrange', prompt: 'p', parts: ['a', 'b'], sentence: 'abc', explanation: '' },
      { kind: 'type', prompt: 'p', accepted: ['ねこ'], explanation: '' },
    ]);
    expect(out.map((e) => e.type)).toEqual(['type']);
  });
});

describe('Gemini client', () => {
  const env = { ...loadEnv({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'primary', GEMINI_FALLBACK_MODEL: 'backup' }) };
  const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('reports not-configured without a key', async () => {
    const client = createGeminiClient(loadEnv({}));
    expect(client.configured).toBe(false);
    await expect(client.generateText({ system: 's', turns: [{ role: 'user', text: 'x' }] })).rejects.toMatchObject({ code: 'ai_not_configured' });
  });

  it('sends the key in a header, never in the URL', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const client = createGeminiClient(env, (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return jsonResponse(200, { candidates: [{ content: { parts: [{ text: 'olá' }] } }] });
    }) as typeof fetch);
    expect(await client.generateText({ system: 's', turns: [{ role: 'user', text: 'x' }] })).toBe('olá');
    expect(calls[0].url).not.toContain('test-key');
    expect((calls[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
  });

  it('retries on overload and falls back to the backup model', async () => {
    const models: string[] = [];
    const client = createGeminiClient(env, (async (url: string) => {
      models.push(url.includes('/primary:') ? 'primary' : 'backup');
      return models.length < 3 ? jsonResponse(503, { error: { message: 'high demand' } }) : jsonResponse(200, { candidates: [{ content: { parts: [{ text: 'ok' }] } }] });
    }) as typeof fetch);
    expect(await client.generateText({ system: 's', turns: [{ role: 'user', text: 'x' }] })).toBe('ok');
    expect(models).toEqual(['primary', 'primary', 'backup']);
  }, 10_000);

  it('falls back to the backup model when the primary hangs, and labels timeouts correctly', async () => {
    const models: string[] = [];
    const hangUntilAborted = (init: RequestInit) => new Promise<Response>((_, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    });
    const client = createGeminiClient(env, (async (url: string, init: RequestInit) => {
      const name = url.includes('/primary:') ? 'primary' : 'backup';
      models.push(name);
      return name === 'primary' ? hangUntilAborted(init) : jsonResponse(200, { candidates: [{ content: { parts: [{ text: 'ok' }] } }] });
    }) as typeof fetch, { firstByteTimeoutMs: 50 });
    expect(await client.generateText({ system: 's', turns: [{ role: 'user', text: 'x' }] })).toBe('ok');
    expect(models).toEqual(['primary', 'backup']);

    const noFallback = createGeminiClient(loadEnv({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'primary', GEMINI_FALLBACK_MODEL: '' }), (async (_url: string, init: RequestInit) => hangUntilAborted(init)) as typeof fetch);
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('t', 'TimeoutError')), 30);
    await expect(noFallback.stream({ system: 's', turns: [{ role: 'user', text: 'x' }] }, () => undefined, controller.signal))
      .rejects.toMatchObject({ code: 'ai_timeout' });
  }, 10_000);

  it('maps quota errors to a friendly message without retrying', async () => {
    let n = 0;
    const client = createGeminiClient(env, (async () => { n++; return jsonResponse(429, { error: { message: 'quota' } }); }) as typeof fetch);
    await expect(client.generateText({ system: 's', turns: [{ role: 'user', text: 'x' }] })).rejects.toMatchObject({ status: 429, code: 'ai_quota' });
    expect(n).toBe(1);
  });

  it('validates structured output against the schema', async () => {
    const client = createGeminiClient(env, (async () => jsonResponse(200, { candidates: [{ content: { parts: [{ text: '{"n":"x"}' }] } }] })) as typeof fetch);
    await expect(client.generateJson({ system: 's', turns: [{ role: 'user', text: 'x' }], responseSchema: {} }, z.object({ n: z.number() })))
      .rejects.toMatchObject({ code: 'ai_bad_shape' });
  });

  it('parses a streamed SSE response', async () => {
    const sse = ['{"candidates":[{"content":{"parts":[{"text":"こん"}]}}]}', '{"candidates":[{"content":{"parts":[{"text":"にちは"}]}}]}']
      .map((d) => `data: ${d}\r\n\r\n`).join('');
    const client = createGeminiClient(env, (async () => new Response(sse, { status: 200 })) as typeof fetch);
    const deltas: string[] = [];
    expect(await client.stream({ system: 's', turns: [{ role: 'user', text: 'x' }] }, (d) => deltas.push(d))).toBe('こんにちは');
    expect(deltas).toEqual(['こん', 'にちは']);
  });
});

describe('Groq client', () => {
  const env = loadEnv({ GROQ_API_KEY: 'gsk-test', GROQ_MODEL: 'openai/gpt-oss-120b', GROQ_FALLBACK_MODEL: 'backup-model' });
  const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const reply = (text: string) => jsonResponse(200, { choices: [{ message: { content: text } }] });
  const turns = [{ role: 'user' as const, text: 'oi' }, { role: 'model' as const, text: 'olá' }, { role: 'user' as const, text: 'x' }];

  it('is the default provider and uses the standard endpoint', () => {
    expect(loadEnv({}).aiProvider).toBe('groq');
    expect(loadEnv({ GEMINI_API_KEY: 'g' }).aiProvider).toBe('gemini');
    expect(loadEnv({ GEMINI_API_KEY: 'g', GROQ_API_KEY: 'q' }).aiProvider).toBe('groq');
    expect(loadEnv({ AI_PROVIDER: 'gemini', GROQ_API_KEY: 'q' }).aiProvider).toBe('gemini');
    expect(loadEnv({}).groqBaseUrl).toBe('https://api.groq.com/openai/v1');
    expect(() => loadEnv({ AI_PROVIDER: 'x' })).toThrow();
  });

  it('reports not-configured without a key', async () => {
    const client = createGroqClient(loadEnv({}));
    expect(client.configured).toBe(false);
    await expect(client.generateText({ system: 's', turns })).rejects.toMatchObject({ code: 'ai_not_configured' });
  });

  it('sends a Bearer key and OpenAI-style messages', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const client = createGroqClient(env, (async (url: string, init: RequestInit) => { calls.push({ url, init }); return reply(' olá '); }) as typeof fetch);
    expect(await client.generateText({ system: 'sys', turns })).toBe('olá');
    expect(calls[0].url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer gsk-test');
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.model).toBe('openai/gpt-oss-120b');
    expect(body.messages.map((m: { role: string }) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(body.reasoning_effort).toBe('low');
  });

  it('requests structured JSON and validates it', async () => {
    let body: Record<string, any> = {};
    const client = createGroqClient(env, (async (_url: string, init: RequestInit) => { body = JSON.parse(String(init.body)); return reply('{"n": 3}'); }) as typeof fetch);
    const out = await client.generateJson({ system: 's', turns, responseSchema: { type: 'OBJECT', properties: { n: { type: 'INTEGER' } }, required: ['n'] } }, z.object({ n: z.number() }));
    expect(out).toEqual({ n: 3 });
    expect(body.response_format.type).toBe('json_schema');
    expect(body.response_format.json_schema.schema).toEqual({ type: 'object', properties: { n: { type: 'integer' } }, required: ['n'], additionalProperties: false });
  });

  it('converts OpenAPI-style schemas, including nullable and arrays', () => {
    expect(toJsonSchema({ type: 'ARRAY', items: { type: 'STRING', nullable: true } })).toEqual({ type: 'array', items: { type: ['string', 'null'] } });
  });

  it('streams SSE deltas and stops at [DONE]', async () => {
    const sse = ['{"choices":[{"delta":{"role":"assistant"}}]}', '{"choices":[{"delta":{"content":"こん"}}]}', '{"choices":[{"delta":{"content":"にちは"}}]}', '[DONE]']
      .map((d) => `data: ${d}

`).join('');
    const client = createGroqClient(env, (async () => new Response(sse, { status: 200 })) as typeof fetch);
    const deltas: string[] = [];
    expect(await client.stream({ system: 's', turns }, (d) => deltas.push(d))).toBe('こんにちは');
    expect(deltas).toEqual(['こん', 'にちは']);
  });

  it('retries on capacity errors, falls back, and maps auth errors', async () => {
    const models: string[] = [];
    const client = createGroqClient(env, (async (_url: string, init: RequestInit) => {
      models.push(JSON.parse(String(init.body)).model);
      return models.length < 3 ? jsonResponse(503, { error: { message: 'over capacity' } }) : reply('ok');
    }) as typeof fetch);
    expect(await client.generateText({ system: 's', turns })).toBe('ok');
    expect(models).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-120b', 'backup-model']);

    const bad = createGroqClient(env, (async () => jsonResponse(401, { error: { message: 'Invalid API Key' } })) as typeof fetch);
    await expect(bad.generateText({ system: 's', turns })).rejects.toMatchObject({ code: 'ai_bad_key' });
  }, 10_000);
});
