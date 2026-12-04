import { Layers, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { StudyItem } from '../../content/types.ts';
import { SpeakButton } from '../components/SpeakButton.tsx';
import { Bar, Button, ButtonLink, Card, ErrorState, PageHeader, Spinner, cx } from '../components/ui.tsx';
import { useUser } from '../hooks/useAuth.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { useStudyTimer } from '../hooks/useStudyTimer.ts';
import { api } from '../lib/api.ts';

interface SessionCard { item: StudyItem; isNew: boolean; lapses: number; intervals: Record<'1' | '2' | '3' | '4', string> }
interface Session { cards: SessionCard[]; dueCount: number; newCount: number }

const RATINGS = [
  { r: 1, label: 'Errei', key: '1', cls: 'border-beni/50 text-beni hover:bg-beni/10' },
  { r: 2, label: 'Difícil', key: '2', cls: 'border-gold/50 text-gold hover:bg-gold/10' },
  { r: 3, label: 'Bom', key: '3', cls: 'border-ok/50 text-ok hover:bg-ok/10' },
  { r: 4, label: 'Fácil', key: '4', cls: 'border-line text-ink hover:bg-surface-2' },
] as const;

/** Human-friendly "in 10 min / 3 d" from an ISO due date. */
export function untilLabel(iso: string, now = Date.now()): string {
  const mins = Math.max(1, Math.round((new Date(iso).getTime() - now) / 60000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} d`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months} m` : `${(days / 365).toFixed(1)} a`;
}

const KIND_LABEL: Record<StudyItem['kind'], string> = { kana: 'Kana', kanji: 'Kanji', vocab: 'Vocabulário', phrase: 'Frase', grammar: 'Gramática' };

export default function Review() {
  const user = useUser();
  useStudyTimer('revisao');
  const { data, error, loading, reload } = useAsync(() => api.get<Session>('/srs/session'));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [tally, setTally] = useState({ again: 0, ok: 0 });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const card = data?.cards[index];

  const rate = async (rating: number) => {
    if (!card || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api.post('/srs/review', { itemKey: card.item.key, rating });
      setTally((t) => (rating === 1 ? { ...t, again: t.again + 1 } : { ...t, ok: t.ok + 1 }));
      setRevealed(false);
      setIndex((i) => i + 1);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Erro ao salvar a revisão.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setRevealed(true); }
      else if (revealed && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro.'} onRetry={reload} />;

  if (data.cards.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Repetição espaçada · FSRS" title="Revisão" jp="復習" />
        <Card className="mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
          <p lang="ja" className="font-display text-5xl text-ok">完了</p>
          <h2 className="font-display text-2xl font-extrabold">Nada para revisar agora</h2>
          <p className="text-muted">Conclua aulas para adicionar itens ao seu baralho. O algoritmo avisa aqui quando cada item precisar ser revisto.</p>
          <ButtonLink to="/aprender">Ir para as aulas</ButtonLink>
        </Card>
      </>
    );
  }

  if (!card) {
    const total = tally.again + tally.ok;
    return (
      <Card className="mx-auto mt-10 flex max-w-lg flex-col items-center gap-5 p-10 text-center animate-rise">
        <p lang="ja" className="font-display text-5xl text-beni">お疲れさま</p>
        <h2 className="font-display text-3xl font-extrabold">Sessão concluída</h2>
        <p className="text-muted">{total} cartões revisados · {tally.ok} lembrados · {tally.again} para rever em breve.</p>
        <div className="flex gap-3">
          <Button variant="secondary" icon={<RotateCw className="size-4" />} onClick={() => { setIndex(0); setTally({ again: 0, ok: 0 }); reload(); }}>Verificar novamente</Button>
          <ButtonLink to="/">Voltar ao início</ButtonLink>
        </div>
      </Card>
    );
  }

  const { item } = card;
  const big = item.kind === 'kana' || item.kind === 'kanji';

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader eyebrow="Repetição espaçada · FSRS" title="Revisão" jp="復習">
        <div className="flex items-center gap-2 text-sm text-muted"><Layers className="size-4" /> {data.dueCount} vencidos · {data.newCount} novos</div>
      </PageHeader>
      <Bar value={index / data.cards.length} className="h-2" />

      <button
        type="button"
        onClick={() => setRevealed(true)}
        className={cx('card relative flex min-h-80 flex-col items-center justify-center gap-4 p-8 text-center transition', !revealed && 'cursor-pointer hover:border-ink/30')}
        aria-label={revealed ? 'Resposta exibida' : 'Mostrar resposta'}
        key={item.key}
      >
        <span className="absolute left-5 top-4 text-[11px] uppercase tracking-[0.18em] text-muted">{KIND_LABEL[item.kind]}{card.isNew && ' · novo'}</span>
        <span lang="ja" className={cx('font-jp font-medium leading-tight animate-pop', big ? 'text-8xl' : 'text-4xl sm:text-5xl')}>{item.jp}</span>
        {revealed ? (
          <div className="flex flex-col items-center gap-2 animate-rise">
            {item.reading && item.reading !== item.jp && <p lang="ja" className="font-jp text-xl text-beni">{item.reading}</p>}
            {user.show_romaji && item.romaji && item.romaji !== item.meaning ? <p className="text-sm text-muted">{item.romaji}</p> : null}
            <p className="text-2xl font-semibold">{item.meaning}</p>
            {item.onyomi && <p className="text-sm text-muted">on <span lang="ja" className="font-jp">{item.onyomi}</span> · kun <span lang="ja" className="font-jp">{item.kunyomi}</span></p>}
            {item.note && <p lang="ja" className="text-sm text-muted">{item.note}</p>}
            {item.kind !== 'grammar' && <SpeakButton text={item.reading ?? item.jp} className="mt-2" />}
          </div>
        ) : <p className="text-sm text-muted">Tente lembrar o significado · toque ou pressione espaço</p>}
      </button>

      {revealed && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 animate-rise">
          {RATINGS.map((b) => (
            <button key={b.r} type="button" disabled={saving} onClick={() => void rate(b.r)}
              className={cx('flex flex-col items-center gap-0.5 rounded-2xl border bg-surface px-3 py-3 transition disabled:opacity-50', b.cls)}>
              <span className="font-semibold">{b.label}</span>
              <span className="text-xs opacity-75">{untilLabel(card.intervals[String(b.r) as '1'])} · {b.key}</span>
            </button>
          ))}
        </div>
      )}
      {saveError && <p role="alert" className="text-center text-sm text-beni">{saveError}</p>}
    </div>
  );
}
