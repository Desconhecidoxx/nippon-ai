import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Exercise, ExerciseResult } from '../../../content/exercise.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { playCorrectSound, playWrongSound } from '../../lib/sfx.ts';
import { prefetchSpeech } from '../../lib/speech.ts';
import { Bar, Button, cx } from '../ui.tsx';
import { type Answer, ArrangeView, ChoiceView, SpeakView } from './ExerciseViews.tsx';
import { TraceView, WriteView } from './WriteViews.tsx';

const TYPE_LABEL: Record<string, string> = {
  'choice:meaning': 'Múltipla escolha', 'choice:jp-pt': 'Japonês → português', 'choice:pt-jp': 'Português → japonês',
  'choice:kanji': 'Identifique o kanji', 'choice:audio': 'Reconheça o áudio', 'choice:blank': 'Complete a frase',
  'choice:reading': 'Leitura', 'choice:romaji': 'Som do caractere', arrange: 'Organize as palavras', type: 'Escreva em japonês', speak: 'Pronúncia', trace: 'Escrita à mão',
};

export function exerciseLabel(ex: Exercise): string {
  return TYPE_LABEL[ex.type === 'choice' ? `choice:${ex.variant}` : ex.type] ?? 'Exercício';
}

function promptText(ex: Exercise): string {
  if (ex.type === 'speak') return ex.target;
  if (ex.type === 'trace') return `${ex.prompt} — ${ex.char}`;
  return ('jp' in ex && ex.jp) ? `${ex.prompt} — ${ex.jp}` : ex.prompt;
}

/** The Japanese audio an exercise plays, if any. */
function audioOf(ex: Exercise | undefined): string | undefined {
  if (!ex) return undefined;
  if (ex.type === 'trace') return undefined;
  return ex.type === 'speak' ? (ex.reading ?? ex.target) : ex.speak;
}

/** Score 0–100 over answered (non-skipped) exercises. */
export function scoreOf(results: ExerciseResult[], skipped: number): number {
  const counted = results.length - skipped;
  if (counted <= 0) return 100;
  return Math.round((results.filter((r) => r.correct).length / counted) * 100);
}

interface Props {
  exercises: Exercise[];
  onFinish: (results: ExerciseResult[], score: number) => void;
  title?: string;
  /** Shows a close button that leaves the exercises. */
  onExit?: () => void;
}

export function ExerciseRunner({ exercises, onFinish, title, onExit }: Props) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [results, setResults] = useState<ExerciseResult[]>([]);
  const [skipped, setSkipped] = useState(0);
  const ex = exercises[index];
  const rate = useAuth().user?.voice_rate ?? 0.9;

  // Focus mode: on phones the app's menus hide while the student practices.
  useEffect(() => {
    document.documentElement.dataset.focus = 'exercises';
    return () => { delete document.documentElement.dataset.focus; };
  }, []);

  // Prepare this exercise's audio and the next one's while the student thinks.
  useEffect(() => {
    for (const text of [audioOf(exercises[index]), audioOf(exercises[index + 1])]) {
      if (text) prefetchSpeech(text, { rate, lang: 'ja-JP' });
    }
  }, [exercises, index, rate]);

  const handleAnswer = (a: Answer) => {
    if (answer) return;
    setAnswer(a);
    if (!a.skipped) (a.correct ? playCorrectSound : playWrongSound)();
    if (a.skipped) setSkipped((s) => s + 1);
    setResults((r) => [...r, {
      itemKey: ex.itemKey, type: ex.type === 'choice' ? `choice:${ex.variant}` : ex.type,
      prompt: promptText(ex).slice(0, 300), given: a.given.slice(0, 300), correct: a.correct,
    }]);
  };

  const next = () => {
    if (!answer) return;
    if (index + 1 >= exercises.length) {
      onFinish(results, scoreOf(results, skipped));
      return;
    }
    setAnswer(null);
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A focused button handles Enter itself (click); avoid advancing twice.
      if (e.key === 'Enter' && answer && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!ex) return null;
  const explanation = 'explanation' in ex ? ex.explanation : undefined;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div className="flex items-center gap-4">
        {onExit && (
          <button type="button" onClick={onExit} aria-label="Sair dos exercícios" className="-ml-1 grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-line/40 hover:text-ink">
            <X className="size-5" />
          </button>
        )}
        <Bar value={(index + (answer ? 1 : 0)) / exercises.length} className="h-2 flex-1" />
        <span className="text-xs tabular-nums text-muted">{index + 1}/{exercises.length}</span>
      </div>

      <div key={index} className="animate-rise">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-beni">{title ?? exerciseLabel(ex)}</p>
        <h2 className="mb-8 text-xl font-semibold leading-snug sm:text-2xl">{ex.prompt}</h2>
        {ex.type === 'choice' && <ChoiceView exercise={ex} locked={!!answer} onAnswer={handleAnswer} />}
        {ex.type === 'arrange' && <ArrangeView exercise={ex} locked={!!answer} onAnswer={handleAnswer} />}
        {ex.type === 'type' && <WriteView exercise={ex} locked={!!answer} onAnswer={handleAnswer} />}
        {ex.type === 'trace' && <TraceView exercise={ex} locked={!!answer} onAnswer={handleAnswer} />}
        {ex.type === 'speak' && <SpeakView exercise={ex} locked={!!answer} onAnswer={handleAnswer} />}
      </div>

      {answer && (
        <div
          role="status"
          className={cx(
            // Phones: a sheet docked to the bottom edge. Larger screens: a floating card.
            'fixed inset-x-0 bottom-0 z-40 flex flex-col gap-3 rounded-t-3xl border-t-2 bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.45)] animate-rise',
            'sm:sticky sm:inset-x-auto sm:bottom-6 sm:flex-row sm:items-center sm:rounded-2xl sm:border-2 sm:p-4',
            answer.skipped ? 'border-line' : answer.correct ? 'border-ok/60 bg-[color-mix(in_srgb,rgb(var(--ok))_10%,rgb(var(--surface)))]' : 'border-beni/60 bg-[color-mix(in_srgb,rgb(var(--beni))_10%,rgb(var(--surface)))]',
          )}
        >
          <div className={cx('grid size-10 shrink-0 place-items-center rounded-full', answer.correct ? 'bg-ok/15 text-ok' : 'bg-beni/15 text-beni')}>
            {answer.correct ? <Check className="size-5" /> : <X className="size-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{answer.skipped ? 'Exercício pulado' : answer.correct ? 'Correto! よくできました' : 'Ainda não.'}</p>
            {!answer.correct && !answer.skipped && (
              <p className="text-sm text-muted">Resposta certa: <span lang="ja" className="font-jp text-ink">{answer.expected}</span>
                {answer.given && <> · você: <span lang="ja" className="font-jp">{answer.given}</span></>}</p>
            )}
            {explanation && <p className="mt-1 text-sm text-muted">{explanation}</p>}
          </div>
          <Button onClick={next} autoFocus size="lg" className={cx('w-full sm:w-auto', answer.correct ? '!bg-ok hover:!bg-ok/90' : '')}>{index + 1 >= exercises.length ? 'Ver resultado' : 'Continuar'}</Button>
        </div>
      )}
    </div>
  );
}
