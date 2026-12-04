import type { ChoiceExercise, Exercise } from '../../content/exercise.ts';
import type { Example, Lesson, StudyItem } from '../../content/types.ts';
import { shuffle } from './japanese.ts';

/**
 * Builds a lesson's exercise set from its own items and examples, so every
 * question is grounded in content the student just studied.
 */

export interface BuildOptions {
  speech: boolean;
  /** Kana lessons open with tracing practice (default true). */
  handwriting?: boolean;
  max?: number;
  random?: () => number;
}

function choice(
  base: Omit<ChoiceExercise, 'type' | 'options' | 'answer'>,
  correct: string,
  pool: string[],
  random: () => number,
): ChoiceExercise | null {
  const distractors = shuffle([...new Set(pool.filter((p) => p && p !== correct))], random).slice(0, 3);
  if (distractors.length < 1) return null;
  const options = shuffle([correct, ...distractors], random);
  return { type: 'choice', ...base, options, answer: options.indexOf(correct) };
}

const notNull = <T,>(v: T | null): v is T => v !== null;

function kanaWordExercises(examples: Example[], r: () => number): Exercise[] {
  const romaji = examples.map((e) => e.romaji ?? '');
  const words = examples.map((e) => e.jp);
  const out: (Exercise | null)[] = [];
  for (const ex of examples) {
    if (!ex.romaji) continue;
    out.push(choice({ variant: 'romaji', prompt: `Como se lê esta palavra? (${ex.pt})`, jp: ex.jp }, ex.romaji, romaji, r));
    out.push(choice({ variant: 'audio', prompt: 'Ouça e escolha a palavra', speak: ex.jp }, ex.jp, words, r));
    out.push({ type: 'type', prompt: `Escreva "${ex.romaji}" (${ex.pt}) em kana`, accepted: [ex.jp], kana: true, hint: 'Escreva com o dedo ou o mouse.' });
  }
  return out.filter(notNull);
}

function kanaExercises(items: StudyItem[], r: () => number): Exercise[] {
  const romaji = items.map((i) => i.romaji ?? i.meaning);
  const glyphs = items.map((i) => i.jp);
  const out: (Exercise | null)[] = [];
  for (const it of items) {
    if (it.romaji?.startsWith('(')) continue; // っ / ー have no sound of their own
    out.push(choice({ variant: 'romaji', prompt: 'Qual é o som deste caractere?', jp: it.jp, itemKey: it.key }, it.romaji ?? '', romaji, r));
    out.push(choice({ variant: 'audio', prompt: 'Ouça e escolha o caractere', speak: it.reading ?? it.jp, itemKey: it.key }, it.jp, glyphs, r));
  }
  const typed = shuffle(items.filter((i) => !i.romaji?.startsWith('(')), r).slice(0, 3).map((it): Exercise => ({
    type: 'type', prompt: `Escreva "${it.romaji}" em kana`, accepted: [it.jp, it.reading ?? it.jp], kana: true,
    hint: 'Escreva com o dedo ou o mouse.', itemKey: it.key,
  }));
  return [...out.filter(notNull), ...typed];
}

/** Most kana a lesson opens with as tracing practice. */
const MAX_TRACES = 6;

/** Tracing practice for each new kana, in the lesson's order. */
function traceExercises(items: StudyItem[]): Exercise[] {
  return items
    .filter((it) => !it.romaji?.startsWith('(') && [...it.jp].length === 1)
    .slice(0, MAX_TRACES)
    .map((it): Exercise => ({ type: 'trace', prompt: `Escreva ${it.jp} (${it.romaji ?? it.reading ?? ''})`, char: it.jp, romaji: it.romaji, itemKey: it.key }));
}

function kanjiExercises(items: StudyItem[], examples: Example[], r: () => number): Exercise[] {
  const meanings = items.map((i) => i.meaning);
  const glyphs = items.map((i) => i.jp);
  const out: (Exercise | null)[] = [];
  for (const it of items) {
    out.push(choice({ variant: 'meaning', prompt: 'O que significa este kanji?', jp: it.jp, itemKey: it.key }, it.meaning, meanings, r));
    out.push(choice({ variant: 'kanji', prompt: `Qual kanji significa "${it.meaning}"?`, itemKey: it.key }, it.jp, glyphs, r));
  }
  const readings = examples.map((e) => e.reading ?? '');
  for (const [i, ex] of examples.entries()) {
    if (!ex.reading || ex.reading === ex.jp) continue;
    out.push(choice({ variant: 'reading', prompt: `Como se lê esta palavra? (${ex.pt})`, jp: ex.jp, itemKey: items[i]?.key }, ex.reading, readings, r));
  }
  return out.filter(notNull);
}

function vocabExercises(items: StudyItem[], r: () => number): Exercise[] {
  const meanings = items.map((i) => i.meaning);
  const words = items.map((i) => i.jp);
  const out: (Exercise | null)[] = [];
  for (const it of items) {
    out.push(choice({ variant: 'meaning', prompt: 'O que significa?', jp: it.jp, speak: it.reading, itemKey: it.key }, it.meaning, meanings, r));
    out.push(choice({ variant: 'pt-jp', prompt: `Como se diz "${it.meaning}"?`, itemKey: it.key }, it.jp, words, r));
    out.push(choice({ variant: 'audio', prompt: 'Ouça e escolha o significado', speak: it.reading ?? it.jp, itemKey: it.key }, it.meaning, meanings, r));
  }
  const typed = shuffle(items.filter((i) => i.reading), r).slice(0, 3).map((it): Exercise => ({
    type: 'type', prompt: `Escreva em japonês: "${it.meaning}"`, accepted: [it.jp, it.reading ?? it.jp], kana: true,
    hint: 'Escreva em kana.', itemKey: it.key,
  }));
  return [...out.filter(notNull), ...typed];
}

function sentenceExercises(examples: Example[], items: StudyItem[], r: () => number): Exercise[] {
  const out: (Exercise | null)[] = [];
  const pts = examples.map((e) => e.pt);
  const jps = examples.map((e) => e.jp);
  const key = items.length === 1 ? items[0].key : undefined;
  for (const ex of examples) {
    const itemKey = key ?? items.find((i) => i.jp === ex.jp)?.key;
    if (ex.blank && ex.distractors?.length && ex.jp.includes(ex.blank)) {
      const options = shuffle([ex.blank, ...ex.distractors.slice(0, 3)], r);
      out.push({
        type: 'choice', variant: 'blank', prompt: `Complete a frase: "${ex.pt}"`, jp: ex.jp.replace(ex.blank, '＿＿'),
        speak: ex.jp, options, answer: options.indexOf(ex.blank), itemKey,
      });
    }
    if (ex.parts && ex.parts.length >= 2) {
      out.push({ type: 'arrange', prompt: `Monte a frase: "${ex.pt}"`, parts: shuffle(ex.parts, r), answer: ex.parts.join(''), speak: ex.jp, itemKey });
    }
    out.push(choice({ variant: 'jp-pt', prompt: 'Traduza para o português', jp: ex.jp, speak: ex.reading ?? ex.jp, itemKey }, ex.pt, pts, r));
    out.push(choice({ variant: 'pt-jp', prompt: `Traduza para o japonês: "${ex.pt}"`, itemKey }, ex.jp, jps, r));
  }
  return out.filter(notNull);
}

function listeningExercises(examples: Example[], items: StudyItem[], r: () => number): Exercise[] {
  const pts = examples.map((e) => e.pt);
  const out: (Exercise | null)[] = examples.map((ex, i) =>
    choice({ variant: 'audio', prompt: 'Ouça e escolha o que foi dito', speak: ex.reading ?? ex.jp, itemKey: items[i]?.key }, ex.pt, pts, r));
  const dictation = examples.filter((e) => e.reading).slice(0, 2).map((ex): Exercise => ({
    type: 'type', prompt: 'Ditado: ouça e escreva em kana', speak: ex.reading, accepted: [ex.reading ?? ex.jp, ex.jp], kana: true,
    hint: `Tradução: ${ex.pt}`, itemKey: items[examples.indexOf(ex)]?.key,
  }));
  return [...out.filter(notNull), ...dictation];
}

function speakExercises(examples: Example[], items: StudyItem[]): Exercise[] {
  return examples.map((ex, i) => ({
    type: 'speak', prompt: `Diga em voz alta: "${ex.pt}"`, target: ex.jp, reading: ex.reading, romaji: ex.romaji, itemKey: items[i]?.key,
  }));
}

export function buildLessonExercises(lesson: Lesson, opts: BuildOptions): Exercise[] {
  const r = opts.random ?? Math.random;
  const max = opts.max ?? 12;
  const { items, examples } = lesson;
  let pool: Exercise[];
  switch (lesson.module) {
    case 'hiragana':
    case 'katakana':
      pool = [...kanaExercises(items, r), ...kanaWordExercises(examples, r)];
      break;
    case 'kanji':
      pool = kanjiExercises(items, examples, r);
      break;
    case 'vocabulario':
      pool = [...vocabExercises(items, r), ...sentenceExercises(examples, [], r).filter((e) => e.type === 'arrange')];
      break;
    case 'leitura':
      pool = [
        ...(lesson.reading?.questions ?? []).map((q): Exercise => ({ type: 'choice', variant: 'reading', prompt: q.question, options: q.options, answer: q.answer })),
        ...vocabExercises(items, r).slice(0, 4),
      ];
      return pool; // comprehension questions keep their order
    case 'escuta':
      pool = listeningExercises(examples, items, r);
      break;
    case 'pronuncia':
      pool = opts.speech ? speakExercises(examples, items) : sentenceExercises(examples, items, r);
      return pool.slice(0, max);
    case 'conversacao':
    case 'cotidiano':
      pool = [...sentenceExercises(examples, items, r), ...(opts.speech ? speakExercises(examples, items).slice(0, 2) : [])];
      break;
    default:
      pool = sentenceExercises(examples, items, r);
  }
  // Keep variety: interleave by type before trimming.
  const byType = new Map<string, Exercise[]>();
  for (const ex of shuffle(pool, r)) {
    const k = ex.type === 'choice' ? `choice:${ex.variant}` : ex.type;
    byType.set(k, [...(byType.get(k) ?? []), ex]);
  }
  const queues = [...byType.values()];
  const picked: Exercise[] = [];
  while (picked.length < max && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && picked.length < max) picked.push(next);
    }
  }
  // Kana lessons open with tracing each new character, like learning on paper.
  const isKana = lesson.module === 'hiragana' || lesson.module === 'katakana';
  return isKana && opts.handwriting !== false ? [...traceExercises(items), ...picked] : picked;
}
