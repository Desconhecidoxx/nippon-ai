import { useEffect, useState } from 'react';
import type { Point } from './strokes.ts';

/**
 * Stroke data for every hiragana and katakana (KanjiVG, CC BY-SA 3.0),
 * loaded on demand so it stays out of the main bundle.
 */

export interface KanaStroke {
  /** SVG path in KanjiVG's 109×109 grid, in stroke order. */
  d: string;
  /** The same stroke sampled to evenly spaced points. */
  p: Point[];
}

export type KanaStrokeMap = Record<string, KanaStroke[]>;

let loaded: Promise<KanaStrokeMap> | null = null;

export function loadKanaStrokes(): Promise<KanaStrokeMap> {
  loaded ??= import('../data/kana-strokes.json').then((m) => (m.default as unknown as { chars: KanaStrokeMap }).chars)
    .catch((error: unknown) => {
      loaded = null;
      throw error;
    });
  return loaded;
}

/** Null while loading (or if loading failed). */
export function useKanaStrokes(): KanaStrokeMap | null {
  const [data, setData] = useState<KanaStrokeMap | null>(null);
  useEffect(() => {
    let alive = true;
    loadKanaStrokes().then((d) => { if (alive) setData(d); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return data;
}

/** Longest answer (in characters) still pleasant to write by hand. */
export const MAX_HANDWRITTEN_CHARS = 6;

/** The first answer that can be written stroke by stroke, or null. */
export function writableAnswer(accepted: string[], strokes: KanaStrokeMap): string | null {
  for (const answer of accepted) {
    const chars = [...answer.replace(/[\s、。！？!?.,]/g, '')];
    if (chars.length > 0 && chars.length <= MAX_HANDWRITTEN_CHARS && chars.every((c) => strokes[c])) return chars.join('');
  }
  return null;
}
