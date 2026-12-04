import { Keyboard, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { TraceExercise, TypeExercise } from '../../../content/exercise.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { type KanaStrokeMap, useKanaStrokes, writableAnswer } from '../../lib/kanaStrokes.ts';
import { speak } from '../../lib/speech.ts';
import { cx } from '../ui.tsx';
import { type PadResult, WritingPad } from '../writing/WritingPad.tsx';
import { type Answer, AudioOrb, BigJp, TypeView } from './ExerciseViews.tsx';

interface ViewProps<E> {
  exercise: E;
  locked: boolean;
  onAnswer: (a: Answer) => void;
}

function Loading() {
  return <div className="grid h-64 place-items-center text-muted"><Loader2 className="size-6 animate-spin" /></div>;
}

/** Trace the kana over a faint guide, then write it once more from memory. */
export function TraceView({ exercise: ex, locked, onAnswer }: ViewProps<TraceExercise>) {
  const strokes = useKanaStrokes();
  const rate = useAuth().user?.voice_rate ?? 0.9;
  const [phase, setPhase] = useState<'trace' | 'memory'>('trace');
  if (!strokes) return <Loading />;
  const charStrokes = strokes[ex.char];
  if (!charStrokes) {
    return (
      <div className="flex flex-col items-center gap-4">
        <BigJp text={ex.char} />
        {!locked && <button type="button" className="text-sm text-muted underline" onClick={() => onAnswer({ correct: false, given: '', expected: ex.char, skipped: true })}>Pular</button>}
      </div>
    );
  }

  const finishTrace = () => {
    void speak(ex.char, { rate, lang: 'ja-JP' });
    setTimeout(() => setPhase('memory'), 450);
  };
  const finishMemory = ({ hinted }: PadResult) => {
    if (!locked) onAnswer({ correct: !hinted, given: hinted ? '' : ex.char, expected: ex.char });
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-3">
        {ex.romaji && <span className="rounded-full bg-beni/10 px-3 py-1 text-sm font-semibold text-beni">{ex.romaji}</span>}
        <span className="text-sm text-muted">{phase === 'trace' ? 'Passo 1 de 2 · trace por cima' : 'Passo 2 de 2 · agora sem guia'}</span>
      </div>
      <WritingPad key={phase} strokes={charStrokes} mode={phase} label={`Escreva ${ex.char}`}
        onComplete={phase === 'trace' ? finishTrace : finishMemory} />
    </div>
  );
}

/** Writes the answer of a kana exercise by hand, one character at a time. */
function HandwrittenAnswer({ ex, target, strokes, locked, onAnswer, onKeyboard }: {
  ex: TypeExercise; target: string; strokes: KanaStrokeMap; locked: boolean;
  onAnswer: (a: Answer) => void; onKeyboard: () => void;
}) {
  const chars = [...target];
  const [index, setIndex] = useState(0);
  const [hinted, setHinted] = useState<boolean[]>([]);
  const [peek, setPeek] = useState(false);

  const done = (result: PadResult) => {
    const marks = [...hinted, result.hinted || peek];
    setHinted(marks);
    setPeek(false);
    if (index + 1 < chars.length) {
      setIndex(index + 1);
      return;
    }
    if (locked) return;
    const correct = marks.every((m) => !m);
    onAnswer({ correct, given: correct ? target : '', expected: target });
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {ex.speak && <AudioOrb text={ex.speak} autoPlay />}
      {ex.jp && <BigJp text={ex.jp} />}
      {chars.length > 1 && (
        <div className="flex gap-1.5" aria-label={`Caractere ${index + 1} de ${chars.length}`}>
          {chars.map((c, i) => (
            <span key={i} lang="ja" className={cx(
              'grid size-11 place-items-center rounded-xl border font-jp text-2xl',
              i < index ? (hinted[i] ? 'border-gold/60 text-gold' : 'border-ok/50 text-ok') : i === index ? 'border-beni bg-beni/5' : 'border-line text-transparent',
            )}>{i < index ? c : '?'}</span>
          ))}
        </div>
      )}
      <WritingPad key={`${index}-${peek}`} strokes={strokes[chars[index]]} mode={peek ? 'trace' : 'memory'}
        label={`Escreva o caractere ${index + 1}`} onComplete={done} />
      <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
        {!peek && <button type="button" className="text-muted underline-offset-4 hover:text-ink hover:underline" onClick={() => setPeek(true)}>Não lembro, mostrar</button>}
        <button type="button" className="inline-flex items-center gap-1.5 text-muted underline-offset-4 hover:text-ink hover:underline" onClick={onKeyboard}>
          <Keyboard className="size-4" /> Usar teclado
        </button>
      </div>
      {ex.hint && !ex.hint.startsWith('Digite') && <p className="text-center text-xs text-muted">{ex.hint}</p>}
    </div>
  );
}

/**
 * Kana answers are written by hand when they are short enough and every
 * character has stroke data; otherwise (or on request) they are typed.
 */
export function WriteView(props: ViewProps<TypeExercise>) {
  const strokes = useKanaStrokes();
  const [keyboard, setKeyboard] = useState(false);
  if (!props.exercise.kana || keyboard) return <TypeView {...props} />;
  if (!strokes) return <Loading />;
  const target = writableAnswer(props.exercise.accepted, strokes);
  if (!target) return <TypeView {...props} />;
  return <HandwrittenAnswer ex={props.exercise} target={target} strokes={strokes} locked={props.locked} onAnswer={props.onAnswer} onKeyboard={() => setKeyboard(true)} />;
}
