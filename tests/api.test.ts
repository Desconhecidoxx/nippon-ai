import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { openDatabase } from '../server/db.ts';
import { loadEnv } from '../server/env.ts';
import type { AiClient } from '../server/ai-types.ts';

/** Fake AI provider: streams a fixed reply and returns canned JSON. */
const fakeGemini: AiClient = {
  provider: 'groq',
  configured: true,
  model: 'fake',
  async generateText() { return 'ok'; },
  async generateJson(opts, schema) {
    const props = (opts.responseSchema as { properties: Record<string, unknown> }).properties;
    const sample = 'tasks' in props
      ? { tasks: [{ activity: 'revisao', minutes: 10, title: 'Revisar', reason: 'r' }, { activity: 'sensei', minutes: 10, title: 'Conversar', reason: 'r' }] }
      : { title: 'Treino', exercises: [{ kind: 'choice', prompt: 'p', options: ['a', 'b'], answer: 0, explanation: 'e' }, { kind: 'arrange', prompt: 'p', parts: ['私は', '学生です'], sentence: '私は学生です', explanation: 'e' }] };
    return schema.parse(sample);
  },
  async stream(_opts, onDelta) { onDelta('こんにちは！'); onDelta(' Tudo bem?'); return 'こんにちは！ Tudo bem?'; },
};

let server: Server;
let base = '';
let cookie = '';

async function call(method: string, path: string, body?: unknown): Promise<{ status: number; json: any; text: string }> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'nippon-ai', 'X-TZ-Offset': '180', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* SSE */ }
  return { status: res.status, json, text };
}

beforeAll(async () => {
  const env = { ...loadEnv({}), databasePath: ':memory:' };
  const app = createApp(openDatabase(':memory:'), env, fakeGemini);
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => { server.close(); });

describe('API', () => {
  it('rejects unauthenticated access', async () => {
    const res = await call('GET', '/stats');
    expect(res.status).toBe(401);
  });

  it('sends security headers with a strict CSP', async () => {
    const res = await fetch(`${base}/api/health`);
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
  });

  it('rejects mutations without the CSRF header', async () => {
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(403);
  });

  it('validates registration input', async () => {
    const res = await call('POST', '/auth/register', { name: 'A', email: 'bad', password: '1' });
    expect(res.status).toBe(400);
  });

  it('registers, logs out and logs back in', async () => {
    expect((await call('POST', '/auth/register', { name: 'Ana', email: 'ana@example.com', password: 'senha-segura' })).status).toBe(201);
    expect((await call('GET', '/auth/me')).json.data.name).toBe('Ana');
    await call('POST', '/auth/logout');
    cookie = '';
    expect((await call('POST', '/auth/login', { email: 'ana@example.com', password: 'errada!!' })).status).toBe(401);
    expect((await call('POST', '/auth/login', { email: 'ana@example.com', password: 'senha-segura' })).status).toBe(200);
  });

  it('completes a lesson and adds its items to the review deck', async () => {
    const res = await call('POST', '/lessons/hiragana-vogais/complete', {
      score: 80,
      results: [{ itemKey: 'hiragana:あ', type: 'choice', prompt: 'あ', given: 'a', correct: true }],
    });
    expect(res.json.data).toMatchObject({ passed: true, addedToReview: 5 });
    const mod = await call('GET', '/modules/hiragana');
    expect(mod.json.data.lessons[0].completed).toBe(true);
  });

  it('schedules a review with FSRS', async () => {
    const session = await call('GET', '/srs/session');
    expect(session.json.data.newCount).toBe(5);
    const review = await call('POST', '/srs/review', { itemKey: 'hiragana:あ', rating: 3 });
    expect(review.status).toBe(200);
    expect(new Date(review.json.data.due).getTime()).toBeGreaterThan(Date.now());
    const stats = await call('GET', '/stats');
    expect(stats.json.data.reviewsToday).toBe(1);
    expect(stats.json.data.kanaLearned).toBe(1);
  });

  it('records study time from heartbeats and caps each beat', async () => {
    expect((await call('POST', '/study/heartbeat', { activity: 'hiragana', seconds: 999 })).status).toBe(400);
    await call('POST', '/study/heartbeat', { activity: 'hiragana', seconds: 60 });
    const stats = await call('GET', '/stats');
    expect(stats.json.data.todaySeconds).toBe(60);
    expect(stats.json.data.streak).toBe(1);
  });

  it('builds a daily plan and lets the Sensei rewrite it', async () => {
    const plan = await call('GET', '/plan/today');
    expect(plan.json.data.source).toBe('rules');
    expect(plan.json.data.tasks.reduce((s: number, t: { minutes: number }) => s + t.minutes, 0)).toBe(20);
    const ai = await call('POST', '/plan/ai');
    expect(ai.json.data.source).toBe('ai');
    expect(ai.json.data.tasks[0].link).toBe('/revisao');
  });

  it('streams a Sensei reply and persists the conversation', async () => {
    const res = await call('POST', '/sensei/chat', { message: 'Olá, Sensei!' });
    expect(res.text).toContain('event: delta');
    expect(res.text).toContain('event: done');
    const list = await call('GET', '/sensei/conversations');
    expect(list.json.data).toHaveLength(1);
    const conv = await call('GET', `/sensei/conversations/${list.json.data[0].id}`);
    expect(conv.json.data.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'model']);
  });

  it('returns personalized exercises, dropping none that are valid', async () => {
    const res = await call('POST', '/sensei/exercises', { count: 3 });
    expect(res.json.data.exercises.map((e: { type: string }) => e.type)).toEqual(['choice', 'arrange']);
  });

  it('updates settings with validation', async () => {
    expect((await call('PUT', '/settings', { dailyGoalMin: 2 })).status).toBe(400);
    expect((await call('PUT', '/settings', { dailyGoalMin: 30, theme: 'light' })).status).toBe(200);
    expect((await call('GET', '/auth/me')).json.data).toMatchObject({ daily_goal_min: 30, theme: 'light' });
  });

  it('does not leak other users\' conversations', async () => {
    cookie = '';
    await call('POST', '/auth/register', { name: 'Bob', email: 'bob@example.com', password: 'outra-senha' });
    expect((await call('GET', '/sensei/conversations/1')).status).toBe(404);
  });
});
