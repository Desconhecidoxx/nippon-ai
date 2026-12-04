import { Dumbbell, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { Exercise, ExerciseResult } from '../../content/exercise.ts';
import type { Lesson, StudyItem } from '../../content/types.ts';
import { ExerciseRunner } from '../components/exercises/ExerciseRunner.tsx';
import { Button, ButtonLink, Card, Eyebrow, Notice, PageHeader, ProgressRing } from '../components/ui.tsx';
import { useStudyTimer } from '../hooks/useStudyTimer.ts';
import { api } from '../lib/api.ts';
import { buildLessonExercises } from '../lib/exercises.ts';
import { shuffle } from '../lib/japanese.ts';

interface DeckEntry { item: StudyItem; reps: number; lapses: number; mastered: boolean }
type Mode = 'sensei' | 'deck';
interface Session { mode: Mode; title: string; exercises: Exercise[] }

const PRACTICE_SIZE = 10;

/** Picks the items most worth practising: most lapses first, then least stable. */
export function pickWeakItems(deck: DeckEntry[], n: number): StudyItem[] {
  const learned = deck.filter((d) => d.reps > 0 && d.item.kind !== 'grammar' && d.item.kind !== 'kana');
  const sorted = [...learned].sort((a, b) => b.lapses - a.lapses || Number(a.mastered) - Number(b.mastered));
  return sorted.slice(0, n).map((d) => d.item);
}

export default function Practice() {
  const [focus, setFocus] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState<Mode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  useStudyTimer(session ? (session.mode === 'sensei' ? 'sensei' : 'revisao') : null);

  const startSensei = async () => {
    setBusy('sensei');
    setError(null);
    try {
      const res = await api.post<{ title: string; exercises: Exercise[] }>('/sensei/exercises', { focus: focus.trim() || undefined, count: 6 });
      setScore(null);
      setSession({ mode: 'sensei', title: res.title, exercises: res.exercises });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao gerar exercícios.');
    } finally {
      setBusy(null);
    }
  };

  const startDeck = async () => {
    setBusy('deck');
    setError(null);
    try {
      const deck = await api.get<DeckEntry[]>('/srs/deck');
      const items = pickWeakItems(deck, 8);
      if (items.length < 2) { setError('Você ainda tem poucos itens aprendidos. Conclua algumas aulas e faça revisões primeiro.'); return; }
      const pseudo: Lesson = {
        id: 'practice', module: 'vocabulario', level: 'N5', order: 0, title: 'Prática', subtitle: '', estimatedMinutes: 10,
        explanation: [], items: shuffle(items), examples: [],
      };
      setScore(null);
      setSession({ mode: 'deck', title: 'Treino dos seus pontos fracos', exercises: buildLessonExercises(pseudo, { speech: false, max: PRACTICE_SIZE }) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao montar o treino.');
    } finally {
      setBusy(null);
    }
  };

  const finish = async (results: ExerciseResult[], s: number) => {
    setScore(s);
    if (!session) return;
    await api.post('/practice/results', { module: session.mode === 'sensei' ? 'sensei' : 'revisao', results }).catch(() => undefined);
  };

  if (session && score === null) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-extrabold">{session.title}</h1>
          <Button variant="ghost" size="sm" onClick={() => setSession(null)}>Sair</Button>
        </div>
        <ExerciseRunner exercises={session.exercises} onFinish={(r, s) => void finish(r, s)} onExit={() => setSession(null)} />
      </div>
    );
  }

  if (session && score !== null) {
    return (
      <Card className="mx-auto mt-6 flex max-w-lg flex-col items-center gap-5 p-10 text-center animate-rise">
        <ProgressRing value={score / 100} size={150}><p className="font-display text-4xl font-extrabold">{score}%</p></ProgressRing>
        <h2 className="font-display text-2xl font-extrabold">{score >= 80 ? 'Excelente!' : score >= 60 ? 'Bom treino!' : 'Continue praticando'}</h2>
        <p className="text-muted">Seus resultados foram salvos e o Sensei vai considerá-los nas próximas conversas e no seu plano.</p>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setSession(null)}>Novo treino</Button>
          <ButtonLink to="/sensei">Tirar dúvidas com o Sensei</ButtonLink>
        </div>
      </Card>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Exercícios personalizados" title="Prática" jp="練習" />
      {error && <div className="mb-6"><Notice tone="warn">{error}</Notice></div>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="relative overflow-hidden p-7">
          <span aria-hidden lang="ja" className="pointer-events-none absolute -right-4 -top-8 font-display text-[140px] text-beni/[0.07]">師</span>
          <Sparkles className="size-6 text-beni" />
          <h2 className="mt-4 font-display text-2xl font-extrabold">Exercícios do Sensei</h2>
          <p className="mt-2 text-sm text-muted">O Sensei cria exercícios novos com base nas suas dificuldades registradas, nos itens que você mais esquece e nos erros recentes.</p>
          <Eyebrow className="mb-2 mt-6">Foco (opcional)</Eyebrow>
          <input value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={200} placeholder="ex.: partículas に e で, verbos na forma て…"
            className="h-12 w-full rounded-xl border border-line bg-bg px-4 text-sm outline-none focus:border-beni" />
          <Button className="mt-5" loading={busy === 'sensei'} onClick={() => void startSensei()} icon={<Sparkles className="size-4" />}>Gerar exercícios</Button>
        </Card>
        <Card className="relative overflow-hidden p-7">
          <span aria-hidden lang="ja" className="pointer-events-none absolute -right-4 -top-8 font-display text-[140px] text-ink/[0.05]">弱</span>
          <Dumbbell className="size-6 text-gold" />
          <h2 className="mt-4 font-display text-2xl font-extrabold">Treino dos pontos fracos</h2>
          <p className="mt-2 text-sm text-muted">Exercícios de múltipla escolha, tradução, áudio e escrita com as palavras e kanji que você mais erra no seu baralho de revisão. Funciona sem internet de IA.</p>
          <Button className="mt-[5.6rem]" variant="secondary" loading={busy === 'deck'} onClick={() => void startDeck()}>Começar treino</Button>
        </Card>
      </div>
    </>
  );
}
