import { MODULE_META } from '../components/modules.ts';
import { StudyChart } from '../components/StudyChart.tsx';
import { Badge, Bar, Card, ErrorState, Eyebrow, PageHeader, ProgressRing, Spinner } from '../components/ui.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { api } from '../lib/api.ts';
import type { Stats } from '../lib/types.ts';

interface Memory { summary: string; strengths: string[]; weaknesses: string[]; recurringMistakes: string[]; topicsCovered: string[]; nextFocus: string[] }

function List({ title, items, tone }: { title: string; items: string[]; tone: 'ok' | 'beni' | 'gold' | 'neutral' }) {
  return (
    <div>
      <Eyebrow className="mb-2">{title}</Eyebrow>
      {items.length === 0 ? <p className="text-sm text-muted">—</p> : (
        <div className="flex flex-wrap gap-2">{items.map((i) => <Badge key={i} tone={tone}>{i}</Badge>)}</div>
      )}
    </div>
  );
}

export default function Progress() {
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.get<Stats>('/stats'), api.get<Memory>('/sensei/memory')]));
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro.'} onRetry={reload} />;
  const [stats, memory] = data;
  const totalMin = stats.history.reduce((s, d) => s + d.minutes, 0);
  const activeDays = stats.history.filter((d) => d.minutes > 0).length;

  return (
    <>
      <PageHeader eyebrow="Painel de evolução" title="Progresso" jp="進歩" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <ProgressRing value={stats.levelProgress / 100} size={180} stroke={13}>
            <div><p className="font-display text-5xl font-extrabold">{stats.level}</p><p className="text-xs text-muted">{stats.levelProgress}% concluído</p></div>
          </ProgressRing>
          <p className="text-sm text-muted">Progresso total do currículo N5→N1: <strong className="text-ink">{stats.overallProgress}%</strong></p>
          <div className="grid w-full grid-cols-2 gap-3 text-left">
            {[
              ['Sequência', `${stats.streak} d`], ['Dias ativos (30d)', activeDays], ['Palavras', stats.wordsLearned], ['Kanji dominados', stats.kanjiMastered],
              ['Kana', stats.kanaLearned], ['Baralho', stats.deckSize],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-2 p-3"><p className="font-display text-xl font-extrabold">{v}</p><p className="text-[11px] text-muted">{k}</p></div>
            ))}
          </div>
        </Card>
        <Card className="p-6 sm:p-8">
          <Eyebrow>Tempo de estudo · 30 dias</Eyebrow>
          <h2 className="mt-1 font-display text-3xl font-extrabold">{Math.floor(totalMin / 60)} h {totalMin % 60} min</h2>
          <StudyChart history={stats.history} goal={stats.goalMinutes} className="mt-8" height={200} />
        </Card>
      </div>

      <Card className="mt-6 p-6 sm:p-8">
        <Eyebrow className="mb-5">Por módulo · aulas concluídas e precisão (14 dias)</Eyebrow>
        <div className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
          {stats.modules.map((m) => (
            <div key={m.module} className="flex items-center gap-4">
              <span lang="ja" className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 font-display text-lg">{MODULE_META[m.module].accent}</span>
              <div className="flex-1">
                <div className="flex justify-between text-sm"><span className="font-medium">{MODULE_META[m.module].name}</span><span className="tabular-nums text-muted">{m.completed}/{m.total}</span></div>
                <Bar value={m.completed / Math.max(1, m.total)} className="mt-1.5" />
                {m.accuracy !== null && <Bar value={m.accuracy / 100} className="mt-1" tone={m.accuracy >= 70 ? 'ok' : 'gold'} />}
              </div>
              <span className="w-14 text-right text-xs tabular-nums text-muted">{m.accuracy !== null ? `${m.accuracy}%` : '—'}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6 p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <Eyebrow>Memória do Sensei</Eyebrow>
            <h2 className="mt-1 font-display text-2xl font-extrabold">O que o Sensei sabe sobre você</h2>
          </div>
          <span lang="ja" className="font-display text-3xl text-beni/60">記憶</span>
        </div>
        <p className="mt-4 text-muted">{memory.summary || 'Converse com o Sensei: a cada algumas mensagens ele atualiza esta ficha com seus pontos fortes, dificuldades e próximos focos.'}</p>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <List title="Pontos fortes" items={memory.strengths} tone="ok" />
          <List title="Dificuldades" items={memory.weaknesses} tone="beni" />
          <List title="Erros recorrentes" items={memory.recurringMistakes} tone="gold" />
          <List title="Próximo foco" items={memory.nextFocus} tone="neutral" />
        </div>
        {stats.recentMistakes.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <Eyebrow className="mb-3">Erros recentes em exercícios</Eyebrow>
            <ul className="space-y-2 text-sm">
              {stats.recentMistakes.map((m, i) => (
                <li key={i} className="flex flex-wrap gap-x-2"><span lang="ja" className="font-jp">{m.prompt}</span><span className="text-muted">→ você respondeu</span><span lang="ja" className="font-jp text-beni">{m.given || '—'}</span></li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </>
  );
}
