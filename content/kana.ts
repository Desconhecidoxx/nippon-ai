import type { Example, Lesson, StudyItem } from './types.ts';

/** [hiragana, katakana, romaji] */
type KanaRow = { id: string; title: string; chars: [string, string, string][]; words: Example[]; note?: string };

const ROWS: KanaRow[] = [
  {
    id: 'vogais', title: 'Vogais あ い う え お',
    chars: [['あ', 'ア', 'a'], ['い', 'イ', 'i'], ['う', 'ウ', 'u'], ['え', 'エ', 'e'], ['お', 'オ', 'o']],
    note: 'As cinco vogais são a base de todo o sistema. A pronúncia é muito parecida com a do português: **a** de "casa", **i** de "vida", **u** mais curto e com lábios pouco arredondados, **e** de "medo", **o** de "ovo".',
    words: [
      { jp: 'あい', romaji: 'ai', pt: 'amor' },
      { jp: 'いえ', romaji: 'ie', pt: 'casa' },
      { jp: 'うえ', romaji: 'ue', pt: 'em cima' },
      { jp: 'アイス', romaji: 'aisu', pt: 'sorvete' },
    ],
  },
  {
    id: 'k', title: 'Linha K か き く け こ',
    chars: [['か', 'カ', 'ka'], ['き', 'キ', 'ki'], ['く', 'ク', 'ku'], ['け', 'ケ', 'ke'], ['こ', 'コ', 'ko']],
    words: [
      { jp: 'かお', romaji: 'kao', pt: 'rosto' },
      { jp: 'あき', romaji: 'aki', pt: 'outono' },
      { jp: 'いけ', romaji: 'ike', pt: 'lago' },
      { jp: 'ケーキ', romaji: 'kēki', pt: 'bolo' },
    ],
  },
  {
    id: 's', title: 'Linha S さ し す せ そ',
    chars: [['さ', 'サ', 'sa'], ['し', 'シ', 'shi'], ['す', 'ス', 'su'], ['せ', 'セ', 'se'], ['そ', 'ソ', 'so']],
    note: 'Atenção: し é pronunciado **shi** (como "xi"), não "si".',
    words: [
      { jp: 'すし', romaji: 'sushi', pt: 'sushi' },
      { jp: 'あさ', romaji: 'asa', pt: 'manhã' },
      { jp: 'せかい', romaji: 'sekai', pt: 'mundo' },
      { jp: 'スキー', romaji: 'sukī', pt: 'esqui' },
    ],
  },
  {
    id: 't', title: 'Linha T た ち つ て と',
    chars: [['た', 'タ', 'ta'], ['ち', 'チ', 'chi'], ['つ', 'ツ', 'tsu'], ['て', 'テ', 'te'], ['と', 'ト', 'to']],
    note: 'ち soa como **tchi** e つ como **tsu** (um "ts" rápido). Não existem "ti" nem "tu" nativos.',
    words: [
      { jp: 'くつ', romaji: 'kutsu', pt: 'sapato' },
      { jp: 'ちかてつ', romaji: 'chikatetsu', pt: 'metrô' },
      { jp: 'とけい', romaji: 'tokei', pt: 'relógio' },
      { jp: 'テスト', romaji: 'tesuto', pt: 'prova' },
    ],
  },
  {
    id: 'n', title: 'Linha N な に ぬ ね の',
    chars: [['な', 'ナ', 'na'], ['に', 'ニ', 'ni'], ['ぬ', 'ヌ', 'nu'], ['ね', 'ネ', 'ne'], ['の', 'ノ', 'no']],
    words: [
      { jp: 'ねこ', romaji: 'neko', pt: 'gato' },
      { jp: 'なつ', romaji: 'natsu', pt: 'verão' },
      { jp: 'いぬ', romaji: 'inu', pt: 'cachorro' },
      { jp: 'テニス', romaji: 'tenisu', pt: 'tênis' },
    ],
  },
  {
    id: 'h', title: 'Linha H は ひ ふ へ ほ',
    chars: [['は', 'ハ', 'ha'], ['ひ', 'ヒ', 'hi'], ['ふ', 'フ', 'fu'], ['へ', 'ヘ', 'he'], ['ほ', 'ホ', 'ho']],
    note: 'O **h** é aspirado, como no inglês "house". ふ fica entre "fu" e "hu", com os lábios quase fechados.',
    words: [
      { jp: 'はな', romaji: 'hana', pt: 'flor' },
      { jp: 'ひと', romaji: 'hito', pt: 'pessoa' },
      { jp: 'ふね', romaji: 'fune', pt: 'barco' },
      { jp: 'コーヒー', romaji: 'kōhī', pt: 'café' },
    ],
  },
  {
    id: 'm', title: 'Linha M ま み む め も',
    chars: [['ま', 'マ', 'ma'], ['み', 'ミ', 'mi'], ['む', 'ム', 'mu'], ['め', 'メ', 'me'], ['も', 'モ', 'mo']],
    words: [
      { jp: 'みみ', romaji: 'mimi', pt: 'orelha' },
      { jp: 'あめ', romaji: 'ame', pt: 'chuva' },
      { jp: 'むすめ', romaji: 'musume', pt: 'filha' },
      { jp: 'メモ', romaji: 'memo', pt: 'anotação' },
    ],
  },
  {
    id: 'y', title: 'Linha Y や ゆ よ',
    chars: [['や', 'ヤ', 'ya'], ['ゆ', 'ユ', 'yu'], ['よ', 'ヨ', 'yo']],
    words: [
      { jp: 'やま', romaji: 'yama', pt: 'montanha' },
      { jp: 'ゆき', romaji: 'yuki', pt: 'neve' },
      { jp: 'よる', romaji: 'yoru', pt: 'noite' },
      { jp: 'ヨーヨー', romaji: 'yōyō', pt: 'ioiô' },
    ],
  },
  {
    id: 'r', title: 'Linha R ら り る れ ろ',
    chars: [['ら', 'ラ', 'ra'], ['り', 'リ', 'ri'], ['る', 'ル', 'ru'], ['れ', 'レ', 're'], ['ろ', 'ロ', 'ro']],
    note: 'O **r** japonês é sempre suave, como o "r" de "caro" — nunca como o "rr" de "carro".',
    words: [
      { jp: 'さくら', romaji: 'sakura', pt: 'cerejeira' },
      { jp: 'くるま', romaji: 'kuruma', pt: 'carro' },
      { jp: 'これ', romaji: 'kore', pt: 'isto' },
      { jp: 'ラーメン', romaji: 'rāmen', pt: 'lámen' },
    ],
  },
  {
    id: 'w', title: 'W e N わ を ん',
    chars: [['わ', 'ワ', 'wa'], ['を', 'ヲ', 'wo'], ['ん', 'ン', 'n']],
    note: 'を é lido **o** e só aparece como partícula de objeto. ん é o único som consonantal isolado e vale uma batida inteira.',
    words: [
      { jp: 'わたし', romaji: 'watashi', pt: 'eu' },
      { jp: 'ほん', romaji: 'hon', pt: 'livro' },
      { jp: 'にほん', romaji: 'nihon', pt: 'Japão' },
      { jp: 'パン', romaji: 'pan', pt: 'pão' },
    ],
  },
  {
    id: 'dakuten', title: 'Dakuten e handakuten',
    chars: [
      ['が', 'ガ', 'ga'], ['ぎ', 'ギ', 'gi'], ['ぐ', 'グ', 'gu'], ['げ', 'ゲ', 'ge'], ['ご', 'ゴ', 'go'],
      ['ざ', 'ザ', 'za'], ['じ', 'ジ', 'ji'], ['ず', 'ズ', 'zu'], ['ぜ', 'ゼ', 'ze'], ['ぞ', 'ゾ', 'zo'],
      ['だ', 'ダ', 'da'], ['で', 'デ', 'de'], ['ど', 'ド', 'do'],
      ['ば', 'バ', 'ba'], ['び', 'ビ', 'bi'], ['ぶ', 'ブ', 'bu'], ['べ', 'ベ', 'be'], ['ぼ', 'ボ', 'bo'],
      ['ぱ', 'パ', 'pa'], ['ぴ', 'ピ', 'pi'], ['ぷ', 'プ', 'pu'], ['ぺ', 'ペ', 'pe'], ['ぽ', 'ポ', 'po'],
    ],
    note: 'As duas marquinhas **゛(dakuten)** tornam o som sonoro: k→g, s→z, t→d, h→b. O círculo **゜(handakuten)** transforma h→p.',
    words: [
      { jp: 'かぎ', romaji: 'kagi', pt: 'chave' },
      { jp: 'ともだち', romaji: 'tomodachi', pt: 'amigo' },
      { jp: 'えんぴつ', romaji: 'enpitsu', pt: 'lápis' },
      { jp: 'テレビ', romaji: 'terebi', pt: 'televisão' },
    ],
  },
  {
    id: 'youon', title: 'Combinações (yōon)',
    chars: [
      ['きゃ', 'キャ', 'kya'], ['きゅ', 'キュ', 'kyu'], ['きょ', 'キョ', 'kyo'],
      ['しゃ', 'シャ', 'sha'], ['しゅ', 'シュ', 'shu'], ['しょ', 'ショ', 'sho'],
      ['ちゃ', 'チャ', 'cha'], ['ちゅ', 'チュ', 'chu'], ['ちょ', 'チョ', 'cho'],
      ['にゃ', 'ニャ', 'nya'], ['ひゃ', 'ヒャ', 'hya'], ['みゃ', 'ミャ', 'mya'],
      ['りゃ', 'リャ', 'rya'], ['ぎゃ', 'ギャ', 'gya'], ['じゃ', 'ジャ', 'ja'],
      ['じゅ', 'ジュ', 'ju'], ['じょ', 'ジョ', 'jo'], ['びょ', 'ビョ', 'byo'],
    ],
    note: 'Um kana terminado em **i** + um や/ゆ/よ **pequeno** forma uma única sílaba: き + ゃ = **kya**.',
    words: [
      { jp: 'おちゃ', romaji: 'ocha', pt: 'chá' },
      { jp: 'でんしゃ', romaji: 'densha', pt: 'trem' },
      { jp: 'びょういん', romaji: 'byōin', pt: 'hospital' },
      { jp: 'ジュース', romaji: 'jūsu', pt: 'suco' },
    ],
  },
  {
    id: 'sokuon', title: 'Consoante dobrada e vogais longas',
    chars: [['っ', 'ッ', '(pausa)'], ['ー', 'ー', '(alonga)']],
    note: 'O **っ pequeno** cria uma pausa curta que dobra a consoante seguinte: きって = **kitte** (selo). Em katakana, o traço **ー** alonga a vogal anterior: コーヒー = kōhī. Em hiragana, a vogal longa se escreve com outra vogal: おかあさん.',
    words: [
      { jp: 'きって', romaji: 'kitte', pt: 'selo' },
      { jp: 'がっこう', romaji: 'gakkō', pt: 'escola' },
      { jp: 'おかあさん', romaji: 'okāsan', pt: 'mãe' },
      { jp: 'サッカー', romaji: 'sakkā', pt: 'futebol' },
      { jp: 'ベッド', romaji: 'beddo', pt: 'cama' },
      { jp: 'ノート', romaji: 'nōto', pt: 'caderno' },
    ],
  },
];

function buildKanaLesson(row: KanaRow, index: number, script: 'hiragana' | 'katakana'): Lesson {
  const col = script === 'hiragana' ? 0 : 1;
  const items: StudyItem[] = row.chars.map((c) => ({
    key: `${script}:${c[0]}`,
    kind: 'kana',
    jp: c[col],
    reading: c[0],
    romaji: c[2],
    meaning: c[2],
  }));
  const scriptName = script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const usage =
    script === 'hiragana'
      ? 'O **hiragana** é usado para palavras nativas, terminações de verbos e partículas gramaticais.'
      : 'O **katakana** é usado para palavras estrangeiras (como コーヒー, café), nomes estrangeiros, onomatopeias e ênfase.';
  const words = row.words.filter((w) => (script === 'katakana' ? /[ァ-ヶー]/.test(w.jp) : !/[ァ-ヶ]/.test(w.jp)));
  return {
    id: `${script}-${row.id}`,
    module: script,
    level: 'N5',
    order: index + 1,
    title: row.title.replace(/[ぁ-ん]+/g, (m) => (script === 'katakana' ? toKatakana(m) : m)),
    subtitle: `${scriptName} · ${row.chars.length} caracteres`,
    estimatedMinutes: Math.max(5, Math.ceil(row.chars.length * 1.2)),
    explanation: [
      {
        heading: `${scriptName}: ${row.title.split(' ').slice(0, 2).join(' ')}`,
        body: [
          ...(index === 0 ? [usage] : []),
          row.note ?? `Memorize a forma de cada caractere associando-a ao som. Ouça a pronúncia, repita em voz alta e depois escreva cada um algumas vezes.`,
          'Clique em cada caractere para ouvir a pronúncia.',
        ],
        table: {
          head: ['Caractere', 'Romaji'],
          rows: row.chars.map((c) => [c[col], c[2]]),
        },
      },
    ],
    items,
    examples: words.length > 0 ? words : row.words.map((w) => ({ ...w, jp: script === 'katakana' ? toKatakana(w.jp) : w.jp })),
  };
}

/** Converts hiragana to katakana by code point offset. */
export function toKatakana(text: string): string {
  return text.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

export const HIRAGANA_LESSONS: Lesson[] = ROWS.map((r, i) => buildKanaLesson(r, i, 'hiragana'));
export const KATAKANA_LESSONS: Lesson[] = ROWS.map((r, i) => buildKanaLesson(r, i, 'katakana'));
