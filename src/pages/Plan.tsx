import { ArrowRight, Check, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MODULE_META } from '../components/modules.ts';
import { Badge, Bar, Button, Card, ErrorState, Notice, PageHeader, Spinner, cx } from '../components/ui.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { api } from '../lib/api.ts';
import type { PlanView } from '../lib/types.ts';

export default function Plan() {
  const { data, error, loading, reload, setData } = useAsync(() => api.get<PlanView>('/plan/today'));
  const [busy, setBusy] = useState<'ai' | 'reset' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const run = async (kind: 'ai' | 'reset') => {
    setBusy(kind);
    setActionError(null);
    try {
      setData(await api.post<PlanView>(kind === 'ai' ? '/plan/ai' : '/plan/reset'));
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Erro ao atualizar o plano.');
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro.'} onRetry={reload} />;
  const total = data.tasks.reduce((s, t) => s + t.minutes, 0);
  const done = data.tasks.reduce((s, t) => s + Math.min(t.minutes, t.doneMinutes), 0);
  const dateLabel = new Date(`${data.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <PageHeader eyebrow={dateLabel} title="Plano de hoje" jp="今日の計画">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<RotateCcw className="size-4" />} loading={busy === 'reset'} onClick={() => void run('reset')}>Recalcular</Button>
          <Button size="sm" icon={<Sparkles className="size-4" />} loading={busy === 'ai'} disabled={!data.aiAvailable} onClick={() => void run('ai')}>Ajustar com o Sensei</Button>
        </div>
      </PageHeader>

      {actionError && <div className="mb-4"><Notice tone="warn">{actionError}</Notice></div>}
      {!data.aiAvailable && <div className="mb-4"><Notice>O ajuste por IA fica disponível quando a chave da IA (GROQ_API_KEY) estiver configurada no .env. O plano automático abaixo já usa seus dados reais de desempenho.</Notice></div>}

      <Card className="mb-6 flex flex-wrap items-center gap-6 p-6">
        <div>
          <p className="font-display text-4xl font-extrabold tabular-nums">{done}<span className="text-xl text-muted">/{total} min</span></p>
          <p className="text-sm text-muted">{data.source === 'ai' ? 'Plano ajustado pelo Sensei AI' : 'Plano automático pelo seu desempenho'}</p>
        </div>
        <Bar value={done / Math.max(1, total)} className="h-2.5 min-w-48 flex-1" tone={done >= total ? 'ok' : 'beni'} />
      </Card>

      <ol className="flex flex-col gap-3 stagger">
        {data.tasks.map((t, i) => {
          const meta = MODULE_META[t.activity];
          return (
            <li key={`${t.activity}-${i}`}>
              <Link to={t.link} className={cx('card group flex items-center gap-5 p-5 transition hover:-translate-y-0.5 hover:border-beni/40', t.done && 'opacity-70')}>
                <span className={cx('grid size-14 shrink-0 place-items-center rounded-2xl font-display text-2xl font-extrabold', t.done ? 'bg-ok/15 text-ok' : 'bg-beni/10 text-beni')} lang="ja">
                  {t.done ? <Check className="size-6" /> : meta.accent}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{t.title}</h2>
                    <Badge>{meta.name}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">{t.reason}</p>
                  <Bar value={t.doneMinutes / Math.max(1, t.minutes)} className="mt-3 max-w-xs" tone={t.done ? 'ok' : 'beni'} />
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-extrabold tabular-nums">{t.minutes}<span className="text-sm text-muted"> min</span></p>
                  <p className="text-xs text-muted">{t.doneMinutes} feitos</p>
                </div>
                <ArrowRight className="size-5 text-muted transition group-hover:translate-x-1 group-hover:text-beni" />
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 text-center text-xs text-muted">O tempo é contado automaticamente enquanto você estuda em cada módulo (com a aba ativa).</p>
    </>
  );
}
