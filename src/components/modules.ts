import type { ActivityId } from '../../content/types.ts';

/** Display metadata for every activity (modules + review + Sensei). */
export const MODULE_META: Record<ActivityId, { name: string; jp: string; accent: string }> = {
  hiragana: { name: 'Hiragana', jp: 'ひらがな', accent: 'あ' },
  katakana: { name: 'Katakana', jp: 'カタカナ', accent: 'ア' },
  kanji: { name: 'Kanji', jp: '漢字', accent: '字' },
  vocabulario: { name: 'Vocabulário', jp: '語彙', accent: '語' },
  gramatica: { name: 'Gramática', jp: '文法', accent: '文' },
  leitura: { name: 'Leitura', jp: '読解', accent: '読' },
  escuta: { name: 'Escuta', jp: '聴解', accent: '聴' },
  pronuncia: { name: 'Pronúncia', jp: '発音', accent: '音' },
  conversacao: { name: 'Conversação', jp: '会話', accent: '話' },
  cotidiano: { name: 'Japonês cotidiano', jp: '日常', accent: '日' },
  revisao: { name: 'Revisão', jp: '復習', accent: '復' },
  sensei: { name: 'Sensei AI', jp: '先生', accent: '師' },
};
