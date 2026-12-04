import { Check, Lock, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { JLPT_LEVELS } from '../../content/types.ts';
import { Badge, ErrorState, Notice, PageHeader, Spinner, cx } from '../components/ui.tsx';
import { useUser } from '../hooks/useAuth.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { api } from '../lib/api.ts';
import type { ModuleDetail } from '../lib/types.ts';

export default function ModulePage() {
  const { module = '' } = useParams();
  const user = useUser();
  const { data, error, loading, reload } = useAsync(() => api.get<ModuleDetail>(`/modules/${module}`), [module]);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro.'} onRetry={reload} />;

  const levels = JLPT_LEVELS.filter((l) => data.lessons.some((s) => s.level === l));
  const hasGenerated = data.lessons.some((l) => l.generated);

  return (
    <>
      <PageHeader eyebrow={<Link to="/aprender" className="hover:text-beni">← Módulos</Link>} title={data.module.name} jp={data.module.jp}>
        <p className="max-w-sm text-sm text-muted">{data.module.description}</p>
      </PageHeader>
      {hasGenerated && !data.aiAvailable && (
        <div className="mb-6"><Notice tone="warn">As aulas de N4 a N1 são escritas pelo Sensei AI na primeira vez que alguém as abre. Configure a chave da IA (<code>GROQ_API_KEY</code>) no arquivo .env para liberá-las.</Notice></div>
      )}
      <div className="flex flex-col gap-10">
        {levels.map((level) => (
          <section key={level} aria-labelledby={`lv-${level}`}>
            <div className="mb-4 flex items-center gap-3">
              <h2 id={`lv-${level}`} className="font-display text-xl font-extrabold">{level}</h2>
              {level === user.level && <Badge tone="beni">Seu nível</Badge>}
              <span className="h-px flex-1 bg-line" />
            </div>
            <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 stagger">
              {data.lessons.filter((l) => l.level === level).map((l) => {
                const blocked = l.generated && !l.ready && !data.aiAvailable;
                const body = (
                  <>
                    <span className={cx('grid size-11 shrink-0 place-items-center rounded-xl border font-display text-sm font-bold',
                      l.completed ? 'border-ok/50 bg-ok/10 text-ok' : 'border-line text-muted')}>
                      {l.completed ? <Check className="size-5" /> : blocked ? <Lock className="size-4" /> : String(l.order).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.title}</span>
                      <span className="block truncate text-xs text-muted">{l.subtitle}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
                      {l.bestScore !== null && <span className="tabular-nums">{l.bestScore}%</span>}
                      {l.generated && !l.ready ? <Sparkles className="size-3.5 text-gold" aria-label="Gerada pelo Sensei" /> : <span>{l.estimatedMinutes} min</span>}
                    </span>
                  </>
                );
                return (
                  <li key={l.id}>
                    {blocked ? (
                      <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 opacity-55">{body}</div>
                    ) : (
                      <Link to={`/aula/${l.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-beni/40">{body}</Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
