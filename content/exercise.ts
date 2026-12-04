/**
 * Exercise model shared by lessons, practice sessions and exercises the
 * Sensei generates. Rendered by the client's ExerciseRunner.
 */

export type ChoiceVariant =
  | 'meaning' // jp → significado
  | 'jp-pt' // tradução japonês → português
  | 'pt-jp' // tradução português → japonês
  | 'kanji' // identificar o kanji
  | 'audio' // reconhecer o áudio
  | 'blank' // completar a frase
  | 'reading' // leitura do kanji / compreensão de texto
  | 'romaji'; // som do kana

export interface ChoiceExercise {
  type: 'choice';
  variant: ChoiceVariant;
  prompt: string;
  /** Japanese text shown big (or spoken, for audio variant). */
  jp?: string;
  /** Text to speak with TTS (defaults to `jp`). */
  speak?: string;
  options: string[];
  answer: number;
  itemKey?: string;
  explanation?: string;
}

export interface ArrangeExercise {
  type: 'arrange';
  prompt: string;
  parts: string[];
  answer: string;
  speak?: string;
  itemKey?: string;
  explanation?: string;
}

export interface TypeExercise {
  type: 'type';
  prompt: string;
  jp?: string;
  /** Accepted answers (kana or kanji). Comparison ignores punctuation/spaces. */
  accepted: string[];
  /** When true the answer is written in kana: by hand when short, else typed in romaji. */
  kana: boolean;
  /** Audio to play (dictation). */
  speak?: string;
  hint?: string;
  itemKey?: string;
  explanation?: string;
}

export interface SpeakExercise {
  type: 'speak';
  prompt: string;
  target: string;
  reading?: string;
  romaji?: string;
  itemKey?: string;
}

/** Write one kana by hand: first tracing over it, then from memory. */
export interface TraceExercise {
  type: 'trace';
  prompt: string;
  /** The kana to write. */
  char: string;
  romaji?: string;
  itemKey?: string;
}

export type Exercise = ChoiceExercise | ArrangeExercise | TypeExercise | SpeakExercise | TraceExercise;

export interface ExerciseResult {
  itemKey?: string;
  type: string;
  prompt: string;
  given: string;
  correct: boolean;
}
