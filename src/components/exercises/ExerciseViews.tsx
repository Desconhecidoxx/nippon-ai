import { Mic, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { bind, unbind } from 'wanakana';
import type { ArrangeExercise, ChoiceExercise, SpeakExercise, TypeExercise } from '../../../content/exercise.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { hasJapanese, isAcceptedAnswer, normalizeAnswer, similarity } from '../../lib/japanese.ts';
import { listen, speak, sttSupported, type ListenHandle } from '../../lib/speech.ts';
import { Button, Notice, cx } from '../ui.tsx';

/** Result an exercise view reports once the student commits an answer. */
export interface Answer {
  correct: boolean;
  given: string;
  /** Correct answer to show in feedback. */
  expected: string;
  skipped?: boolean;
}

interface ViewProps<E> {
  exercise: E;
  locked: boolean;
  onAnswer: (a: Answer) => void;
}

function usePlay() {
  const { user } = useAuth();
  return (text: string) => speak(text, { rate: user?.voice_rate ?? 0.9, lang: 'ja-JP' });
}

export function BigJp({ text }: { text: string }) {
  const len = [...text].length;
  const size = len <= 2 ? 'text-7xl sm:text-8xl' : len <= 6 ? 'text-5xl sm:text-6xl' : len <= 14 ? 'text-3xl sm:text-4xl' : 'text-2xl';
  return <p lang="ja" className={cx('font-jp font-medium leading-tight tracking-wide', size)}>{text}</p>;
}

export function AudioOrb({ text, autoPlay }: { text: string; autoPlay: boolean }) {
  const play = usePlay();
  useEffect(() => { if (autoPlay) void play(text); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button
      type="button" onClick={() => void play(text)}
      className="mx-auto grid size-24 place-items-center rounded-full border border-beni/40 bg-beni/10 text-beni transition hover:scale-105 hover:bg-beni/15"
      aria-label="Ouvir o áudio novamente"
    >
      <Volume2 className="size-9" />
    </button>
  );
}

export function ChoiceView({ exercise: ex, locked, onAnswer }: ViewProps<ChoiceExercise>) {
  const [picked, setPicked] = useState<number | null>(null);
  const play = usePlay();
  const isAudio = ex.variant === 'audio';
  const jpOptions = ex.options.some(hasJapanese);

  const choose = (i: number) => {
    if (locked) return;
    setPicked(i);
    onAnswer({ correct: i === ex.answer, given: ex.options[i], expected: ex.options[ex.answer] });
    if (ex.speak && !isAudio) void play(ex.speak);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= ex.options.length) choose(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex min-h-36 flex-col items-center justify-center gap-4 text-center">
        {isAudio ? <AudioOrb text={ex.speak ?? ex.jp ?? ''} autoPlay /> : ex.jp && <BigJp text={ex.jp} />}
      </div>
      <div className={cx('grid gap-3', ex.options.length > 2 && 'sm:grid-cols-2')}>
        {ex.options.map((opt, i) => {
          const state = locked ? (i === ex.answer ? 'right' : i === picked ? 'wrong' : 'idle') : 'idle';
          return (
            <button
              key={`${opt}-${i}`}
              type="button"
              onClick={() => choose(i)}
              disabled={locked}
              className={cx(
                'group flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all',
                state === 'idle' && 'border-line bg-surface hover:-translate-y-0.5 hover:border-ink/30',
                state === 'right' && 'border-ok bg-ok/10 animate-pop',
                state === 'wrong' && 'border-beni bg-beni/10 animate-shake',
                locked && state === 'idle' && 'opacity-50',
              )}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md border border-line text-[11px] text-muted">{i + 1}</span>
              <span lang={jpOptions ? 'ja' : undefined} className={cx(jpOptions ? 'font-jp text-xl' : 'text-[15px]')}>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ArrangeView({ exercise: ex, locked, onAnswer }: ViewProps<ArrangeExercise>) {
  const [chosen, setChosen] = useState<number[]>([]);
  const remaining = ex.parts.map((p, i) => ({ p, i })).filter(({ i }) => !chosen.includes(i));
  const sentence = chosen.map((i) => ex.parts[i]).join('');
  const check = () => onAnswer({ correct: normalizeAnswer(sentence) === normalizeAnswer(ex.answer), given: sentence, expected: ex.answer });

  return (
    <div className="flex flex-col gap-6">
      <div className="min-h-20 rounded-2xl border border-dashed border-line p-3">
        <div className="flex min-h-12 flex-wrap gap-2">
          {chosen.map((i) => (
            <button key={i} type="button" disabled={locked} onClick={() => setChosen((c) => c.filter((x) => x !== i))}
              lang="ja" className="rounded-xl border border-ink/20 bg-surface-2 px-3.5 py-2 font-jp text-lg animate-pop">
              {ex.parts[i]}
            </button>
          ))}
          {chosen.length === 0 && <span className="self-center px-2 text-sm text-muted">Toque nas palavras na ordem certa</span>}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {remaining.map(({ p, i }) => (
          <button key={i} type="button" disabled={locked} onClick={() => setChosen((c) => [...c, i])}
            lang="ja" className="rounded-xl border border-line bg-surface px-3.5 py-2 font-jp text-lg transition hover:-translate-y-0.5 hover:border-ink/30">
            {p}
          </button>
        ))}
      </div>
      {!locked && <Button className="self-center" disabled={remaining.length > 0} onClick={check}>Verificar</Button>}
    </div>
  );
}

export function TypeView({ exercise: ex, locked, onAnswer }: ViewProps<TypeExercise>) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');

  useEffect(() => {
    const el = ref.current;
    if (!el || !ex.kana) return;
    bind(el, { IMEMode: 'toHiragana' });
    el.focus();
    return () => unbind(el);
  }, [ex]);

  const submit = () => {
    const given = ref.current?.value ?? value;
    if (!given.trim() || locked) return;
    onAnswer({ correct: isAcceptedAnswer(given, ex.accepted), given, expected: ex.accepted[0] });
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {ex.speak && <AudioOrb text={ex.speak} autoPlay />}
      {ex.jp && <BigJp text={ex.jp} />}
      <form className="flex w-full max-w-md flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input
          ref={ref} lang="ja" autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={locked}
          onInput={(e) => setValue((e.target as HTMLInputElement).value)}
          aria-label="Sua resposta em japonês"
          placeholder={ex.kana ? 'digite em romaji → かな' : 'sua resposta'}
          className="h-14 w-full rounded-2xl border border-line bg-surface px-5 text-center font-jp text-2xl outline-none transition focus:border-beni"
        />
        {ex.hint && <p className="text-center text-xs text-muted">{ex.hint}</p>}
        {!locked && <Button type="submit" disabled={!value.trim()}>Verificar</Button>}
      </form>
    </div>
  );
}

const PASS_SIMILARITY = 0.75;

export function SpeakView({ exercise: ex, locked, onAnswer }: ViewProps<SpeakExercise>) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState<string | null>(null);
  const handle = useRef<ListenHandle | null>(null);
  const play = usePlay();
  useEffect(() => () => handle.current?.abort(), []);

  if (!sttSupported()) {
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <BigJp text={ex.target} />
        <Notice tone="warn">Seu navegador não tem reconhecimento de voz, então não dá para avaliar a pronúncia aqui. Use o Chrome, Edge ou Safari. Este exercício não conta na nota.</Notice>
        {!locked && <Button variant="secondary" onClick={() => onAnswer({ correct: false, given: '', expected: ex.target, skipped: true })}>Pular exercício</Button>}
      </div>
    );
  }

  const start = async () => {
    setError(null);
    setHeard('');
    setListening(true);
    const { handle: h, result } = listen('ja-JP', setHeard);
    handle.current = h;
    try {
      const text = await result;
      if (!text) { setError('Não ouvi nada. Toque no microfone e fale de novo.'); return; }
      const score = Math.max(similarity(text, ex.target), ex.reading ? similarity(text, ex.reading) : 0);
      onAnswer({ correct: score >= PASS_SIMILARITY, given: text, expected: ex.target });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha no microfone.');
    } finally {
      setListening(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex items-center gap-3">
        <BigJp text={ex.target} />
        <button type="button" onClick={() => void play(ex.reading ?? ex.target)} className="grid size-10 place-items-center rounded-full border border-line text-muted hover:text-beni" aria-label="Ouvir modelo">
          <Volume2 className="size-4" />
        </button>
      </div>
      {ex.romaji && <p className="text-sm text-muted">{ex.romaji}</p>}
      <button
        type="button" disabled={locked}
        onClick={() => (listening ? handle.current?.stop() : void start())}
        className={cx('grid size-20 place-items-center rounded-full text-white transition', listening ? 'bg-beni animate-listen' : 'bg-beni hover:scale-105', locked && 'opacity-40')}
        aria-label={listening ? 'Parar gravação' : 'Falar'}
      >
        {listening ? <Square className="size-7" /> : <Mic className="size-8" />}
      </button>
      <p lang="ja" className="min-h-7 font-jp text-lg text-muted">{heard || (listening ? 'ouvindo…' : 'Toque e fale')}</p>
      {error && <p className="text-sm text-beni">{error}</p>}
    </div>
  );
}
