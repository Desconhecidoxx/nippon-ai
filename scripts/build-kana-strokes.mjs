#!/usr/bin/env node
/**
 * Builds src/data/kana-strokes.json from KanjiVG (stroke paths in the official
 * stroke order, 109×109 grid) for every hiragana and katakana.
 *
 * KanjiVG — Copyright (C) 2009-2023 Ulrich Apel — CC BY-SA 3.0
 * https://kanjivg.tagaini.net · The generated file keeps that license.
 *
 * Usage: npx tsx scripts/build-kana-strokes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { samplePath } from '../src/lib/strokes.ts';

const BASE = 'https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'kana-strokes.json');
const POINTS_PER_STROKE = 24;

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const codepoints = [...range(0x3041, 0x3096), ...range(0x30a1, 0x30fa), 0x30fc];

const round = (n) => Math.round(n * 10) / 10;

async function strokesOf(cp) {
  const file = cp.toString(16).padStart(5, '0');
  const res = await fetch(`${BASE}/${file}.svg`);
  if (!res.ok) return null;
  const svg = await res.text();
  const paths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  if (paths.length === 0) return null;
  return paths.map((d) => ({ d, p: samplePath(d, POINTS_PER_STROKE).map(([x, y]) => [round(x), round(y)]) }));
}

const chars = {};
let missing = [];
for (let i = 0; i < codepoints.length; i += 12) {
  const batch = codepoints.slice(i, i + 12);
  const results = await Promise.all(batch.map(strokesOf));
  batch.forEach((cp, j) => {
    if (results[j]) chars[String.fromCodePoint(cp)] = results[j];
    else missing.push(String.fromCodePoint(cp));
  });
}

const data = {
  source: 'KanjiVG (https://kanjivg.tagaini.net), Copyright (C) 2009-2023 Ulrich Apel',
  license: 'CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)',
  viewBox: 109,
  chars,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(data));
console.log(`${Object.keys(chars).length} kana written to ${path.relative(process.cwd(), OUT)}`);
if (missing.length) console.log(`not in KanjiVG: ${missing.join(' ')}`);
