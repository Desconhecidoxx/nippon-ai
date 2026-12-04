import { toHiragana, toKatakana } from 'wanakana';

import { JP_CHAR } from '../../content/speech.ts';

export { segmentForSpeech, type SpeechSegment } from '../../content/speech.ts';

export function hasJapanese(text: string): boolean {
  return JP_CHAR.test(text);
}

/**
 * Normalizes an answer for comparison: drops spaces and punctuation,
 * folds katakana to hiragana and full-width to half-width.
 */
export function normalizeAnswer(text: string): string {
  return toHiragana(
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s。、．，,.!?！？「」『』()（）〜~・…'"]/g, ''),
    { passRomaji: true },
  );
}

export function isAcceptedAnswer(given: string, accepted: readonly string[]): boolean {
  const g = normalizeAnswer(given);
  if (!g) return false;
  return accepted.some((a) => normalizeAnswer(a) === g);
}

/** Similarity 0..1 based on Levenshtein distance (used for pronunciation). */
export function similarity(a: string, b: string): number {
  const x = normalizeAnswer(a);
  const y = normalizeAnswer(b);
  if (!x && !y) return 1;
  const dp = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array<number>(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) dp[0][j] = j;
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
  }
  return 1 - dp[x.length][y.length] / Math.max(x.length, y.length);
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export { toHiragana, toKatakana };
