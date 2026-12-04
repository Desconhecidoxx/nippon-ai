import { advancedStubs } from './advanced.ts';
import { GRAMMAR_LESSONS } from './grammar.ts';
import { HIRAGANA_LESSONS, KATAKANA_LESSONS } from './kana.ts';
import { KANJI_LESSONS } from './kanji.ts';
import {
  CONVERSATION_LESSONS,
  DAILY_LESSONS,
  LISTENING_LESSONS,
  PRONUNCIATION_LESSONS,
  READING_LESSONS,
} from './skills.ts';
import type { Lesson, LessonStub, ModuleId, ModuleInfo } from './types.ts';
import { VOCAB_LESSONS } from './vocab.ts';

export const MODULES: ModuleInfo[] = [
  { id: 'hiragana', name: 'Hiragana', jp: 'ひらがな', description: 'O primeiro alfabeto: sons básicos e partículas.', activity: 'hiragana' },
  { id: 'katakana', name: 'Katakana', jp: 'カタカナ', description: 'Palavras estrangeiras, nomes e ênfase.', activity: 'katakana' },
  { id: 'kanji', name: 'Kanji', jp: '漢字', description: 'Ideogramas com leituras on e kun.', activity: 'kanji' },
  { id: 'vocabulario', name: 'Vocabulário', jp: '語彙', description: 'Palavras organizadas por tema e nível.', activity: 'vocabulario' },
  { id: 'gramatica', name: 'Gramática', jp: '文法', description: 'Partículas, conjugações e estruturas.', activity: 'gramatica' },
  { id: 'leitura', name: 'Leitura', jp: '読解', description: 'Textos graduados com perguntas.', activity: 'leitura' },
  { id: 'escuta', name: 'Escuta', jp: '聴解', description: 'Compreensão auditiva com áudio.', activity: 'escuta' },
  { id: 'pronuncia', name: 'Pronúncia', jp: '発音', description: 'Fale e receba avaliação por voz.', activity: 'pronuncia' },
  { id: 'conversacao', name: 'Conversação', jp: '会話', description: 'Situações reais com o Sensei AI.', activity: 'conversacao' },
  { id: 'cotidiano', name: 'Japonês cotidiano', jp: '日常会話', description: 'Frases práticas para o dia a dia.', activity: 'cotidiano' },
];

export const STATIC_LESSONS: Lesson[] = [
  ...HIRAGANA_LESSONS,
  ...KATAKANA_LESSONS,
  ...KANJI_LESSONS,
  ...VOCAB_LESSONS,
  ...GRAMMAR_LESSONS,
  ...READING_LESSONS,
  ...LISTENING_LESSONS,
  ...PRONUNCIATION_LESSONS,
  ...CONVERSATION_LESSONS,
  ...DAILY_LESSONS,
];

const toStub = (l: Lesson): LessonStub => ({
  id: l.id,
  module: l.module,
  level: l.level,
  order: l.order,
  title: l.title,
  subtitle: l.subtitle,
  estimatedMinutes: l.estimatedMinutes,
  generated: false,
});

export const ALL_STUBS: LessonStub[] = [...STATIC_LESSONS.map(toStub), ...advancedStubs()];

const STATIC_BY_ID = new Map(STATIC_LESSONS.map((l) => [l.id, l]));
const STUB_BY_ID = new Map(ALL_STUBS.map((s) => [s.id, s]));

export function findStaticLesson(id: string): Lesson | undefined {
  return STATIC_BY_ID.get(id);
}

export function findStub(id: string): LessonStub | undefined {
  return STUB_BY_ID.get(id);
}

export function stubsForModule(module: ModuleId): LessonStub[] {
  return ALL_STUBS.filter((s) => s.module === module);
}
