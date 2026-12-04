import { useState } from 'react';
import { Logo } from '../components/Logo.tsx';
import { Button, cx } from '../components/ui.tsx';
import { useAuth, useUser } from '../hooks/useAuth.tsx';

const LEVELS = [
  { id: 'N5', title: 'Do zero', desc: 'Nunca estudei ou sei poucas palavras. Começo pelo hiragana.' },
  { id: 'N4', title: 'Básico', desc: 'Leio kana, conheço o básico de gramática e uns 100 kanji.' },
  { id: 'N3', title: 'Intermediário', desc: 'Converso sobre o cotidiano e leio textos simples.' },
  { id: 'N2', title: 'Avançado', desc: 'Leio notícias e entendo conversas naturais.' },
  { id: 'N1', title: 'Fluente', desc: 'Quero refinar nuances, keigo e textos acadêmicos.' },
];
const GOALS = [10, 20, 30, 45, 60];

export function Onboarding() {
  const user = useUser();
  const { updateSettings } = useAuth();
  const [level, setLevel] = useState(user.level);
  const [goal, setGoal] = useState(20);
  const [romaji, setRomaji] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    setBusy(true);
    try {
      await updateSettings({ level, dailyGoalMin: goal, showRomaji: romaji, onboarded: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-6 py-10">
      <Logo />
      <div className="mt-12 animate-rise">
        <p lang="ja" className="font-display text-2xl text-beni">ようこそ、{user.name}さん</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold">Vamos montar seu caminho.</h1>
      </div>

      <h2 className="mt-12 text-sm font-semibold uppercase tracking-[0.18em] text-muted">Seu nível atual</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 stagger">
        {LEVELS.map((l) => (
          <button key={l.id} type="button" onClick={() => setLevel(l.id as typeof level)}
            className={cx('flex items-center gap-4 rounded-2xl border p-4 text-left transition', level === l.id ? 'border-beni bg-beni/8' : 'border-line bg-surface hover:border-ink/30')}>
            <span className={cx('grid size-12 shrink-0 place-items-center rounded-xl font-display text-lg font-extrabold', level === l.id ? 'bg-beni text-white' : 'bg-surface-2 text-muted')}>{l.id}</span>
            <span><span className="block font-semibold">{l.title}</span><span className="text-sm text-muted">{l.desc}</span></span>
          </button>
        ))}
      </div>

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-[0.18em] text-muted">Meta diária</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {GOALS.map((g) => (
          <button key={g} type="button" onClick={() => setGoal(g)}
            className={cx('h-11 rounded-full border px-5 text-sm font-medium transition', goal === g ? 'border-beni bg-beni text-white' : 'border-line hover:border-ink/30')}>
            {g} min/dia
          </button>
        ))}
      </div>

      <label className="mt-10 flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface p-4">
        <span><span className="block font-semibold">Mostrar romaji</span><span className="text-sm text-muted">Letras latinas ajudam no início. Desative quando já ler kana.</span></span>
        <input type="checkbox" checked={romaji} onChange={(e) => setRomaji(e.target.checked)} className="size-5 accent-[rgb(var(--beni))]" />
      </label>

      {error && <p role="alert" className="mt-4 text-sm text-beni">{error}</p>}
      <Button size="lg" className="mt-10 self-start" loading={busy} onClick={() => void finish()}>Começar a estudar</Button>
    </div>
  );
}
