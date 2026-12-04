import { Link } from 'react-router-dom';
import { MODULE_META } from '../components/modules.ts';
import { Bar, ErrorState, PageHeader, Spinner } from '../components/ui.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { api } from '../lib/api.ts';
import type { ModuleSummary } from '../lib/types.ts';

export default function Learn() {
  const { data, error, loading, reload } = useAsync(() => api.get<ModuleSummary[]>('/modules'));
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro.'} onRetry={reload} />;
  return (
    <>
      <PageHeader eyebrow="Currículo JLPT N5 → N1" title="Aprender" jp="学ぶ" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger">
        {data.map((m, i) => (
          <Link key={m.id} to={`/aprender/${m.id}`}
            className="card group relative overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:border-beni/40">
            <span aria-hidden lang="ja" className="pointer-events-none absolute -right-3 -top-6 font-display text-[120px] font-extrabold leading-none text-ink/[0.04] transition group-hover:text-beni/10">
              {MODULE_META[m.id].accent}
            </span>
            <p className="text-xs tabular-nums text-muted">{String(i + 1).padStart(2, '0')}</p>
            <h2 className="mt-6 font-display text-2xl font-extrabold">{m.name}</h2>
            <p lang="ja" className="font-jp text-sm text-beni">{m.jp}</p>
            <p className="mt-3 min-h-10 text-sm text-muted">{m.description}</p>
            <div className="mt-5 flex items-center gap-3">
              <Bar value={m.completed / Math.max(1, m.total)} className="flex-1" />
              <span className="text-xs tabular-nums text-muted">{m.completed}/{m.total}</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
