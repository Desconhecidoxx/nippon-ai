import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import type { AiClient } from '../server/ai-types.ts';
import { openDatabase } from '../server/db.ts';
import { loadEnv } from '../server/env.ts';
import { buildSsml, createTtsService, geminiStyle, type TtsService } from '../server/tts.ts';
import { splitForVoice } from '../src/lib/appVoice.ts';

const voices = { ja: 'ja-JP-NanamiNeural', pt: 'pt-BR-FranciscaNeural' };
const tmpDirs: string[] = [];
const tmpDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nippon-tts-'));
  tmpDirs.push(dir);
  return dir;
};
afterAll(() => { for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true }); });

describe('SSML for the app voice', () => {
  it('switches between the Japanese and Portuguese voices and escapes text', () => {
    const ssml = buildSsml({ text: 'Diga **こんにちは** <agora> & sorria', lang: 'auto', rate: 0.9 }, voices)!;
    expect(ssml).toContain('<voice name="pt-BR-FranciscaNeural"><prosody rate="+5%">Diga</prosody></voice>');
    expect(ssml).toContain('<voice name="ja-JP-NanamiNeural"><prosody rate="-10%">こんにちは</prosody></voice>');
    expect(ssml).toContain('&lt;agora &amp; sorria'); // '>' is stripped as markdown; '<' and '&' are escaped
    expect(ssml).not.toContain('**');
  });
  it('reads everything with the Japanese voice when asked', () => {
    const ssml = buildSsml({ text: 'あ', lang: 'ja-JP', rate: 1 }, voices)!;
    expect(ssml.match(/<voice /g)).toHaveLength(1);
    expect(ssml).toContain('rate="+0%">あ<');
  });
  it('returns null when there is nothing to read', () => {
    expect(buildSsml({ text: '***', lang: 'auto', rate: 1 }, voices)).toBeNull();
  });
});

describe('TTS service (Azure)', () => {
  const env = { ...loadEnv({ AZURE_SPEECH_KEY: 'azure-key', AZURE_SPEECH_REGION: 'brazilsouth' }) };
  const mp3 = Buffer.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3]);

  it('calls Azure once and serves repeats from the disk cache', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(mp3, { status: 200 });
    }) as typeof fetch;
    const dir = tmpDir();
    const tts = createTtsService(env, fakeFetch, dir);
    const req = { text: 'ありがとう', lang: 'ja-JP' as const, rate: 0.9 };
    const first = await tts.synthesize(req);
    expect(first.type).toBe('audio/mpeg');
    expect(Buffer.compare(first.audio, mp3)).toBe(0);
    expect(Buffer.compare((await tts.synthesize(req)).audio, mp3)).toBe(0);
    // A fresh service (e.g. after a restart) still uses the cache on disk.
    await createTtsService(env, fakeFetch, dir).synthesize(req);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://brazilsouth.tts.speech.microsoft.com/cognitiveservices/v1');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['Ocp-Apim-Subscription-Key']).toBe('azure-key');
    expect(headers['Content-Type']).toBe('application/ssml+xml');
    expect(String(calls[0].init.body)).toContain('ja-JP-NanamiNeural');
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.mp3'))).toHaveLength(1);
  });

  it('shares one request between simultaneous calls for the same text', async () => {
    let n = 0;
    const tts = createTtsService(env, (async () => { n++; return new Response(mp3, { status: 200 }); }) as typeof fetch, tmpDir());
    await Promise.all([1, 2, 3].map(() => tts.synthesize({ text: 'ねこ', lang: 'ja-JP', rate: 1 })));
    expect(n).toBe(1);
  });

  it('explains missing configuration and Azure errors', async () => {
    const off = createTtsService(loadEnv({ TTS_PROVIDER: 'azure' }), fetch, tmpDir());
    expect(off.configured).toBe(false);
    await expect(off.synthesize({ text: 'あ', lang: 'ja-JP', rate: 1 })).rejects.toMatchObject({ code: 'tts_not_configured' });

    const badKey = createTtsService(env, (async () => new Response('', { status: 401 })) as typeof fetch, tmpDir());
    await expect(badKey.synthesize({ text: 'あ', lang: 'ja-JP', rate: 1 })).rejects.toMatchObject({ code: 'tts_bad_key' });
  });

  it('refuses a region that would change the host', () => {
    expect(() => createTtsService(loadEnv({ AZURE_SPEECH_KEY: 'k', AZURE_SPEECH_REGION: 'evil.com/x' }), fetch, tmpDir())).toThrow();
  });
});

describe('TTS service (Gemini)', () => {
  const env = loadEnv({ GEMINI_API_KEY: 'gem-key' });
  const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(40, 1)]);
  const reply = () => Response.json({ steps: [{ content: [{ type: 'audio', mime_type: 'audio/wav', data: wav.toString('base64') }] }] });

  it('is the default engine when only the Gemini key is set', () => {
    expect(env.ttsProvider).toBe('gemini');
    expect(env.ttsVoice).toBe('Kore');
    expect(loadEnv({ GEMINI_API_KEY: 'k', AZURE_SPEECH_KEY: 'a', TTS_PROVIDER: 'azure' }).ttsProvider).toBe('azure');
    expect(loadEnv({ TTS_VOICE: 'aoede' }).ttsVoice).toBe('Aoede');
    expect(() => loadEnv({ TTS_VOICE: 'Siri' })).toThrow();
  });

  it('asks the Interactions API for the chosen voice and caches WAV audio', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return reply(); }) as typeof fetch;
    const dir = tmpDir();
    const tts = createTtsService(env, fakeFetch, dir);
    const req = { text: 'Diga **こんにちは** (konnichiwa)', lang: 'auto' as const, rate: 0.9, voice: 'Aoede' };
    const clip = await tts.synthesize(req);
    expect(clip.type).toBe('audio/wav');
    expect(Buffer.compare(clip.audio, wav)).toBe(0);
    await tts.synthesize(req);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
    expect((calls[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe('gem-key');
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.model).toBe('gemini-3.8-flash-tts');
    expect(body.response_format).toEqual({ type: 'audio' });
    expect(body.generation_config.speech_config).toEqual([{ voice: 'Aoede' }]);
    const part = body.input[0].content[0];
    expect(part.text).toBe('Diga こんにちは'); // markdown and romaji are not read aloud
    expect(part.annotations[0]).toEqual({ type: 'speech_metadata', style: geminiStyle(req) });
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.wav'))).toHaveLength(1);

    // Another voice is another clip.
    await tts.synthesize({ ...req, voice: 'Leda' });
    expect(calls).toHaveLength(2);
  });

  it('describes the speed and language in the reading style', () => {
    expect(geminiStyle({ text: 'あ', lang: 'ja-JP', rate: 0.6 })).toMatch(/very slowly.*native speaker/);
    expect(geminiStyle({ text: 'a', lang: 'auto', rate: 1 })).toMatch(/natural pace.*Brazilian/);
  });

  it('falls back to the lighter model when the quota runs out', async () => {
    const models: string[] = [];
    const fakeFetch = (async (_url: string, init: RequestInit) => {
      const { model } = JSON.parse(String(init.body));
      models.push(model);
      return model === 'gemini-3.8-flash-tts' ? new Response('{}', { status: 429 }) : reply();
    }) as typeof fetch;
    const clip = await createTtsService(env, fakeFetch, tmpDir()).synthesize({ text: 'ねこ', lang: 'ja-JP', rate: 1 });
    expect(clip.type).toBe('audio/wav');
    expect(models).toEqual(['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']);
  });

  it('explains a bad key and a reply without audio', async () => {
    const badKey = createTtsService(env, (async () => new Response('{"error":{"message":"API key not valid"}}', { status: 400 })) as typeof fetch, tmpDir());
    await expect(badKey.synthesize({ text: 'あ', lang: 'ja-JP', rate: 1 })).rejects.toMatchObject({ code: 'tts_bad_key' });
    const silent = createTtsService(env, (async () => Response.json({ steps: [] })) as typeof fetch, tmpDir());
    await expect(silent.synthesize({ text: 'あ', lang: 'ja-JP', rate: 1 })).rejects.toMatchObject({ code: 'tts_empty' });
    const off = createTtsService(loadEnv({ TTS_PROVIDER: 'gemini' }), fetch, tmpDir());
    await expect(off.synthesize({ text: 'あ', lang: 'ja-JP', rate: 1 })).rejects.toMatchObject({ code: 'tts_not_configured' });
  });
});

describe('TTS route', () => {
  it('requires login, returns the clip and uses the voice saved in settings', async () => {
    const spoken: { text: string; voice?: string }[] = [];
    const fakeTts: TtsService = {
      configured: true,
      provider: 'gemini',
      voiceInfo: { default: 'Kore' },
      async synthesize(req) { spoken.push({ text: req.text, voice: req.voice }); return { audio: Buffer.from('RIFFfake'), type: 'audio/wav' }; },
    };
    const ai = { provider: 'groq', configured: false, model: 'x' } as unknown as AiClient;
    const app = createApp(openDatabase(':memory:'), { ...loadEnv({}), databasePath: ':memory:' }, ai, fakeTts);
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'nippon-ai' };
    try {
      expect((await fetch(`${base}/tts`, { method: 'POST', headers, body: '{"text":"あ"}' })).status).toBe(401);

      const reg = await fetch(`${base}/auth/register`, { method: 'POST', headers, body: JSON.stringify({ name: 'Ana', email: 'ana@example.test', password: 'senha-segura-1' }) });
      const cookie = (reg.headers.get('set-cookie') ?? '').split(';')[0];
      const authed = { ...headers, Cookie: cookie };

      const status = await (await fetch(`${base}/tts/status`, { headers: authed })).json();
      expect(status.data).toEqual({ configured: true, provider: 'gemini', voices: { default: 'Kore' } });

      const say = (body: object) => fetch(`${base}/tts`, { method: 'POST', headers: authed, body: JSON.stringify(body) });
      const res = await say({ text: 'ありがとう', lang: 'ja-JP', rate: 0.9 });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('audio/wav');
      expect(await res.text()).toBe('RIFFfake');

      const saved = await fetch(`${base}/settings`, { method: 'PUT', headers: authed, body: JSON.stringify({ voiceName: 'Sulafat' }) });
      expect(saved.status).toBe(200);
      const me = await (await fetch(`${base}/auth/me`, { headers: authed })).json();
      expect(me.data.voice_name).toBe('Sulafat');
      await say({ text: 'ねこ' });
      await say({ text: 'いぬ', voice: 'Leda' }); // preview of another voice
      expect(spoken).toEqual([{ text: 'ありがとう', voice: undefined }, { text: 'ねこ', voice: 'Sulafat' }, { text: 'いぬ', voice: 'Leda' }]);

      expect((await say({ text: 'あ', voice: 'Siri' })).status).toBe(400);
      expect((await fetch(`${base}/settings`, { method: 'PUT', headers: authed, body: JSON.stringify({ voiceName: 'Siri' }) })).status).toBe(400);

      const tooLong = await fetch(`${base}/tts`, { method: 'POST', headers: authed, body: JSON.stringify({ text: 'あ'.repeat(1001) }) });
      expect(tooLong.status).toBe(400);
    } finally {
      server.close();
    }
  });
});

describe('splitting long text for the app voice', () => {
  it('keeps short text whole and splits long text at sentence ends', () => {
    expect(splitForVoice('こんにちは。元気ですか？')).toEqual(['こんにちは。元気ですか？']);
    const long = 'Frase número um. '.repeat(80);
    const chunks = splitForVoice(long, 200);
    expect(chunks.every((c) => c.length <= 200)).toBe(true);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(long.trim());
    expect(chunks[0].endsWith('.')).toBe(true);
  });
});
