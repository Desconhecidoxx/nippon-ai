import { appVoiceStatus, appVoiceSupported, playAppVoice, prefetchAppVoice, stopAppVoice } from './appVoice.ts';
import { segmentForSpeech, type SpeechSegment } from './japanese.ts';

/**
 * Voice features:
 * - speech output: the app's natural server voice (see appVoice.ts) when the
 *   server has it, otherwise the browser's own voices (Web Speech API);
 * - speech recognition (STT) for voice conversation and pronunciation drills.
 *   Recognition is available in Chrome, Edge and Safari; Firefox lacks it.
 */

/* ── Text to speech ───────────────────────────────────────────────────── */

let voicesCache: SpeechSynthesisVoice[] = [];

const browserTtsSupported = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** True when this device can play speech, with the app voice or the browser's. */
export const ttsSupported = (): boolean => browserTtsSupported() || appVoiceSupported();

/** Event fired on `window` when audio could not be played, with a user-facing message. */
export const TTS_PROBLEM_EVENT = 'nippon:tts-problem';

export type TtsProblem = 'no-japanese-voice' | 'no-voice' | 'blocked' | 'failed';

const PROBLEM_MESSAGES: Record<TtsProblem, string> = {
  'no-japanese-voice': 'A voz natural do app ainda não está ativada no servidor (GEMINI_API_KEY no .env), e este navegador não tem voz japonesa própria, por isso o japonês ficou mudo.',
  'no-voice': 'A voz natural do app ainda não está ativada no servidor (GEMINI_API_KEY no .env), e este navegador não tem nenhuma voz própria.',
  blocked: 'O navegador bloqueou o áudio. Clique em qualquer lugar da página e tente de novo.',
  failed: 'Não foi possível tocar o áudio. Verifique o volume do sistema e tente de novo.',
};

function reportProblem(problem: TtsProblem): void {
  window.dispatchEvent(new CustomEvent(TTS_PROBLEM_EVENT, { detail: { problem, message: PROBLEM_MESSAGES[problem] } }));
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!browserTtsSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) {
    voicesCache = now;
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    const done = () => {
      voicesCache = window.speechSynthesis.getVoices();
      resolve(voicesCache);
    };
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

const normLang = (v: SpeechSynthesisVoice): string => v.lang.replace('_', '-');

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const prefix = lang.slice(0, 2);
  const candidates = voicesCache.filter((v) => normLang(v).startsWith(prefix));
  // Prefer high-quality voices (e.g. "Google 日本語", "Microsoft Nanami Online (Natural)"), then the exact locale.
  return (
    candidates.find((v) => /google|natural|online|premium|enhanced/i.test(v.name) && normLang(v) === lang) ??
    candidates.find((v) => normLang(v) === lang) ??
    candidates[0]
  );
}

export async function hasJapaneseVoice(): Promise<boolean> {
  await loadVoices();
  return Boolean(pickVoice('ja-JP'));
}

let speakToken = 0;
/**
 * Utterances being spoken. Chrome can garbage-collect an utterance mid-speech
 * (it then goes silent and never fires `end`), so we keep a reference.
 */
const activeUtterances = new Set<SpeechSynthesisUtterance>();

export function stopSpeaking(): void {
  speakToken += 1;
  stopAppVoice();
  if (browserTtsSupported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) window.speechSynthesis.cancel();
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Chrome drops an utterance queued right after cancel(); a short pause avoids it. */
const AFTER_CANCEL_DELAY_MS = 80;
/** If speech has not started by then, Chrome silently dropped it. */
const START_TIMEOUT_MS = 2500;

type SegmentOutcome = 'ok' | 'not-started' | 'blocked' | 'error' | 'cancelled';

function speakSegment(seg: SpeechSegment, rate: number, token: number): Promise<SegmentOutcome> {
  return new Promise((resolve) => {
    if (token !== speakToken) return resolve('cancelled');
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = seg.lang;
    const voice = pickVoice(seg.lang);
    if (voice) u.voice = voice;
    u.rate = rate;
    let started = false;
    const finish = (outcome: SegmentOutcome) => {
      clearTimeout(watchdog);
      activeUtterances.delete(u);
      resolve(outcome);
    };
    const watchdog = setTimeout(() => {
      if (!started && !window.speechSynthesis.speaking) finish('not-started');
    }, START_TIMEOUT_MS);
    u.onstart = () => { started = true; };
    u.onend = () => finish('ok');
    u.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') return finish('cancelled');
      finish(e.error === 'not-allowed' ? 'blocked' : 'error');
    };
    activeUtterances.add(u);
    window.speechSynthesis.resume(); // Chrome can be left paused, which silences everything
    window.speechSynthesis.speak(u);
  });
}

/** Prepares the app voice for text the student is about to hear (no-op without the app voice). */
export function prefetchSpeech(text: string, opts: { rate?: number; lang?: 'auto' | 'ja-JP' } = {}): void {
  if (!text.trim() || !appVoiceSupported()) return;
  void appVoiceStatus().then((s) => {
    if (s.configured) prefetchAppVoice(text, { lang: opts.lang ?? 'auto', rate: opts.rate ?? 0.9 });
  });
}

type SpeakOptions = { rate?: number; lang?: 'auto' | 'ja-JP'; /** Gemini voice to preview instead of the chosen one. */ voice?: string };

/**
 * Speaks text, switching between a Japanese and a Portuguese voice for mixed
 * content. Uses the app's natural voice when the server has it and falls back
 * to the browser's voices. Resolves true when it played, false when it could
 * not (the reason is broadcast with TTS_PROBLEM_EVENT).
 */
export async function speak(text: string, opts: SpeakOptions = {}): Promise<boolean> {
  if (!text.trim()) return false;
  const hadSpeech = browserTtsSupported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
  stopSpeaking();
  const token = speakToken;
  const isCurrent = () => token === speakToken;

  if (appVoiceSupported() && (await appVoiceStatus()).configured && isCurrent()) {
    const outcome = await playAppVoice(text, { lang: opts.lang ?? 'auto', rate: opts.rate ?? 0.9, voice: opts.voice }, isCurrent);
    if (outcome === 'ok') return true;
    if (outcome === 'cancelled' || !isCurrent()) return false;
    // The server voice failed (offline, quota…): fall back to the browser's voice.
  }
  if (!browserTtsSupported()) {
    reportProblem('no-voice');
    return false;
  }
  return speakWithBrowser(text, opts, token, hadSpeech);
}

async function speakWithBrowser(text: string, opts: SpeakOptions, token: number, hadSpeech: boolean): Promise<boolean> {
  await loadVoices();
  if (hadSpeech) await wait(AFTER_CANCEL_DELAY_MS);
  if (token !== speakToken) return false;

  const rate = opts.rate ?? 0.9;
  let segments: SpeechSegment[] = opts.lang === 'ja-JP' ? [{ lang: 'ja-JP', text }] : segmentForSpeech(text);
  if (voicesCache.length === 0) {
    reportProblem('no-voice');
    return false;
  }
  if (segments.some((s) => s.lang === 'ja-JP') && !pickVoice('ja-JP')) {
    // Without a Japanese voice the browser reads kana with another voice, which is silent or wrong:
    // say why, and still read the Portuguese parts of mixed text.
    reportProblem('no-japanese-voice');
    segments = segments.filter((s) => s.lang !== 'ja-JP');
    if (segments.length === 0) return false;
  }
  for (const seg of segments) {
    if (token !== speakToken) return false;
    const segRate = seg.lang === 'ja-JP' ? rate : Math.min(1.1, rate + 0.15);
    let outcome = await speakSegment(seg, segRate, token);
    if (outcome === 'not-started' && token === speakToken) {
      window.speechSynthesis.cancel();
      await wait(AFTER_CANCEL_DELAY_MS);
      outcome = await speakSegment(seg, segRate, token);
    }
    if (outcome === 'cancelled') return false;
    if (outcome !== 'ok') {
      reportProblem(outcome === 'blocked' ? 'blocked' : 'failed');
      return false;
    }
  }
  return true;
}

/* ── Speech recognition ───────────────────────────────────────────────── */

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence: number } }>;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const sttSupported = (): boolean => recognitionCtor() !== null;

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Permissão de microfone negada. Libere o microfone nas configurações do navegador.',
  'service-not-allowed': 'O navegador bloqueou o reconhecimento de voz neste site.',
  'no-speech': 'Não ouvi nada. Tente falar mais perto do microfone.',
  'audio-capture': 'Nenhum microfone encontrado.',
  network: 'O reconhecimento de voz precisa de internet e falhou. Tente de novo.',
  'language-not-supported': 'Este navegador não reconhece fala neste idioma.',
};

export interface ListenHandle {
  stop: () => void;
  abort: () => void;
}

/**
 * Starts listening once. `onInterim` receives partial text; the promise
 * resolves with the final transcript ('' if nothing was heard).
 */
export function listen(
  lang: 'ja-JP' | 'pt-BR',
  onInterim: (text: string) => void,
): { handle: ListenHandle; result: Promise<string> } {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    return {
      handle: { stop() {}, abort() {} },
      result: Promise.reject(new Error('Seu navegador não suporta reconhecimento de voz. Use o Chrome, Edge ou Safari.')),
    };
  }
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = '';
  let aborted = false;
  const result = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      onInterim(finalText + interim);
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted' || (e.error === 'no-speech' && aborted)) return;
      if (e.error === 'no-speech') return resolve('');
      reject(new Error(ERROR_MESSAGES[e.error] ?? `Falha no reconhecimento de voz (${e.error}).`));
    };
    rec.onend = () => resolve(aborted ? '' : finalText.trim());
  });
  try {
    rec.start();
  } catch (error) {
    return { handle: { stop() {}, abort() {} }, result: Promise.reject(error instanceof Error ? error : new Error(String(error))) };
  }
  return {
    handle: {
      stop: () => rec.stop(),
      abort: () => { aborted = true; rec.abort(); },
    },
    result,
  };
}
