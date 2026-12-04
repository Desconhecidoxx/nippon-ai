import { describe, expect, it } from 'vitest';
import strokeData from '../src/data/kana-strokes.json';
import { type KanaStrokeMap, writableAnswer } from '../src/lib/kanaStrokes.ts';
import { type Point, flattenPath, matchStroke, polylineLength, resample } from '../src/lib/strokes.ts';
import { splitForVoice } from '../src/lib/appVoice.ts';

const kana = (strokeData as unknown as { chars: KanaStrokeMap }).chars;
const shift = (pts: Point[], dx: number, dy: number): Point[] => pts.map(([x, y]) => [x + dx, y + dy]);
/** A hand-drawn copy: small wobble along the stroke. */
const wobble = (pts: Point[]): Point[] => pts.map(([x, y], i) => [x + Math.sin(i) * 2, y + Math.cos(i * 1.7) * 2]);

describe('stroke data', () => {
  it('has every hiragana and katakana in stroke order', () => {
    expect(Object.keys(kana).length).toBeGreaterThanOrEqual(177);
    expect(kana['あ']).toHaveLength(3);
    expect(kana['が']).toHaveLength(5);
    expect(kana['ア']).toHaveLength(2);
    expect(kana['あ'][0].p).toHaveLength(24);
  });
});

describe('path geometry', () => {
  it('follows absolute and relative commands', () => {
    expect(flattenPath('M0,0 L10,0 l0,10')).toEqual([[0, 0], [10, 0], [10, 10]]);
    const curve = flattenPath('M0,0c0,0,10,0,10,0', 4);
    expect(curve[curve.length - 1]).toEqual([10, 0]);
    expect(flattenPath('M1,1H5V4')).toEqual([[1, 1], [5, 1], [5, 4]]);
  });
  it('resamples evenly', () => {
    const pts = resample([[0, 0], [30, 0]], 4);
    expect(pts.map((p) => Math.round(p[0]))).toEqual([0, 10, 20, 30]);
    expect(polylineLength(pts)).toBeCloseTo(30);
  });
});

describe('checking a drawn stroke', () => {
  const first = kana['あ'][0].p;
  const second = kana['あ'][1].p;
  it('accepts a wobbly copy and a slightly offset one', () => {
    expect(matchStroke(wobble(first), first).ok).toBe(true);
    expect(matchStroke(shift(first, 6, 5), first).ok).toBe(true);
  });
  it('says when the stroke was drawn backwards', () => {
    const check = matchStroke([...first].reverse(), first);
    expect(check.ok).toBe(false);
    expect(check.reversed).toBe(true);
  });
  it('refuses another stroke, a far one and a tap', () => {
    expect(matchStroke(second, first).ok).toBe(false);
    expect(matchStroke(shift(first, 40, 40), first).ok).toBe(false);
    expect(matchStroke([[40, 40], [40.2, 40.1]], first).ok).toBe(false);
  });
  it('is more lenient when writing from memory', () => {
    const offset = shift(first, 18, 12);
    expect(matchStroke(offset, first).ok).toBe(false);
    expect(matchStroke(offset, first, 1.35).ok).toBe(true);
  });
});

describe('which answers are written by hand', () => {
  it('picks the first short answer made only of kana', () => {
    expect(writableAnswer(['猫', 'ねこ'], kana)).toBe('ねこ');
    expect(writableAnswer(['すし。'], kana)).toBe('すし');
    expect(writableAnswer(['わたしはがくせいです'], kana)).toBeNull();
  });
});

describe('voice clips', () => {
  it('starts long text with a short clip', () => {
    const long = 'Esta é uma frase de exemplo para a voz. '.repeat(20);
    const chunks = splitForVoice(long);
    expect(chunks[0].length).toBeLessThanOrEqual(140);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(long.trim());
  });
});
