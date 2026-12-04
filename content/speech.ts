/** Text helpers shared by the browser voice and the server voice. */

/** Matches hiragana, katakana, kanji, and Japanese punctuation. */
export const JP_CHAR = /[　-〿぀-ゟ゠-ヿ㐀-䶿一-鿿ｦ-ﾟ々〆ー]/;

export interface SpeechSegment {
  lang: 'ja-JP' | 'pt-BR';
  text: string;
}

/** Removes code blocks, corrections, markdown symbols and romaji in parentheses. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[correção:[^\]]*\]/gi, ' ')
    .replace(/[*_`#>|]/g, '')
    .replace(/\(([a-zA-Zāīūēō\s.,'-]+)\)/g, ' ') // romaji in parentheses
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits mixed Portuguese/Japanese text into runs so each run can be read
 * by a voice of the right language. Markdown symbols are stripped.
 */
export function segmentForSpeech(text: string): SpeechSegment[] {
  const clean = cleanForSpeech(text);
  const segments: SpeechSegment[] = [];
  let current: SpeechSegment | null = null;
  for (const ch of clean) {
    const isJp = JP_CHAR.test(ch);
    const neutral = /[\s\d.,!?:;\-–—"'()]/.test(ch);
    const lang: SpeechSegment['lang'] = isJp ? 'ja-JP' : 'pt-BR';
    if (current && (neutral || current.lang === lang)) {
      current.text += ch;
    } else {
      current = { lang, text: ch };
      segments.push(current);
    }
  }
  return segments.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => /[\p{L}\p{N}]/u.test(s.text));
}
