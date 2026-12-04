import { ArrowRight, BookMarked, Check, Clock, Flame, Languages, Layers, MessageCircle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MODULE_META } from '../components/modules.ts';
import { StudyChart } from '../components/StudyChart.tsx';
import { Badge, Bar, ButtonLink, Card, ErrorState, Eyebrow, ProgressRing, Spinner, cx } from '../components/ui.tsx';
import { useUser } from '../hooks/useAuth.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { api } from '../lib/api.ts';
import type { PlanView, Stats } from '../lib/types.ts';

function greeting(): { jp: string; pt: string } {
  const h = new Date().getHours();
  if (h < 11) return { jp: 'おはようございます', pt: 'Bom dia' };
  if (h < 18) return { jp: 'こんにちは', pt: 'Boa tarde' };
  return { jp: 'こんばんは', pt: 'Boa noite' };
}

function Metric({ icon: Icon, label, value, sub, tone }: { icon: typeof Flame; label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <Icon className={cx('size-4', tone ?? 'text-muted')} />
      <div>
        <p className="font-display text-3xl font-extrabold tabular-nums leading-none">{value}</p>
        <p className="mt-1.5 text-xs text-muted">{label}{sub && <span className="text-muted/70"> · {sub}</span>}</p>
      </div>
    </div>
  );
}

export function Dashboard() {
  const user = useUser();
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.get<Stats>('/stats'), api.get<PlanView>('/plan/today')]));
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? 'Erro ao carregar.'} onRetry={reload} />;
  const [stats, plan] = data;
  const g = greeting();
  const todayMin = Math.floor(stats.todaySeconds / 60);
  const goalPct = Math.min(1, todayMin / Math.max(1, stats.goalMinutes));
  const nextTask = plan.tasks.find((t) => !t.done) ?? plan.tasks[0];
  const firstVisit = stats.lessonsCompleted === 0 && stats.deckSize === 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Hero */}
      <Card className="seigaiha relative overflow-hidden p-6 sm:p-9 animate-rise">
        <span aria-hidden lang="ja" className="vertical-jp pointer-events-none absolute right-6 top-5 hidden font-display text-5xl text-ink/[0.05] sm:block">継続は力なり</span>
        <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p lang="ja" className="font-jp text-sm tracking-[0.3em] text-beni">{g.jp}</p>
            <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{g.pt}, {user.name}.</h1>
            <p className="mt-3 text-muted">
              {firstVisit
                ? 'Sua jornada começa agora. O Sensei montou o primeiro plano para você.'
                : stats.streak > 0
                  ? `Você está há ${stats.streak} ${stats.streak === 1 ? 'dia' : 'dias'} seguidos estudando. Não quebre a sequência!`
                  : 'Que tal retomar hoje? Uma sessão curta já conta.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {nextTask && <ButtonLink to={nextTask.link} icon={<ArrowRight className="size-4" />}>{firstVisit ? 'Começar primeira aula' : 'Continuar estudando'}</ButtonLink>}
              <ButtonLink to="/sensei" variant="secondary" icon={<MessageCircle className="size-4" />}>Falar com o Sensei</ButtonLink>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <ProgressRing value={stats.levelProgress / 100} size={148} stroke={11}>
              <div>
                <p className="font-display text-4xl font-extrabold">{stats.level}</p>
                <p className="text-xs text-muted">{stats.levelProgress}% do nível</p>
              </div>
            </ProgressRing>
          </div>
        </div>
      </Card>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 stagger">
        <Metric icon={Flame} label="dias seguidos" value={stats.streak} tone="text-beni" />
        <Metric icon={Clock} label="min hoje" value={todayMin} sub={`meta ${stats.goalMinutes}`} />
        <Metric icon={Languages} label="palavras aprendidas" value={stats.wordsLearned} />
        <Metric icon={BookMarked} label="kanji dominados" value={stats.kanjiMastered} sub={`${stats.kanjiSeen} vistos`} />
        <Metric icon={Layers} label="revisões pendentes" value={stats.dueNow} tone={stats.dueNow ? 'text-gold' : undefined} />
        <Metric icon={Sparkles} label="progresso geral" value={`${stats.overallProgress}%`} sub={`${stats.lessonsCompleted} aulas`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Plan */}
        <Card className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Eyebrow>Plano de hoje {plan.source === 'ai' && '· ajustado pelo Sensei'}</Eyebrow>
              <h2 className="mt-1 font-display text-2xl font-extrabold">{todayMin} de {stats.goalMinutes} minutos</h2>
            </div>
            <Link to="/plano" className="text-sm text-muted hover:text-beni">Ver plano →</Link>
          </div>
          <Bar value={goalPct} className="mt-4 h-2" tone={goalPct >= 1 ? 'ok' : 'beni'} />
          <ul className="mt-5 divide-y divide-line">
            {plan.tasks.map((t) => (
              <li key={`${t.activity}-${t.title}`}>
                <Link to={t.link} className="group flex items-center gap-4 py-3">
                  <span className={cx('grid size-9 shrink-0 place-items-center rounded-full border', t.done ? 'border-ok bg-ok/15 text-ok' : 'border-line text-muted')}>
                    {t.done ? <Check className="size-4" /> : <span lang="ja" className="font-jp text-xs">{MODULE_META[t.activity]?.jp.slice(0, 1)}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cx('block truncate text-[15px] font-medium', t.done && 'text-muted line-through')}>{t.title}</span>
                    <span className="block truncate text-xs text-muted">{t.reason}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted">{t.doneMinutes}/{t.minutes} min</span>
                  <ArrowRight className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-beni" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* Evolution */}
        <Card className="flex flex-col p-6">
          <Eyebrow>Evolução · 30 dias</Eyebrow>
          <h2 className="mt-1 font-display text-2xl font-extrabold">{stats.history.reduce((s, d) => s + d.minutes, 0)} min estudados</h2>
          <StudyChart history={stats.history} goal={stats.goalMinutes} className="mt-6" />
          {stats.weakItems.length > 0 && (
            <div className="mt-6 border-t border-line pt-4">
              <p className="mb-2 text-xs text-muted">Itens que você mais esquece</p>
              <div className="flex flex-wrap gap-2">
                {stats.weakItems.slice(0, 6).map((w) => <Badge key={w.jp} tone="beni"><span lang="ja" className="font-jp">{w.jp}</span> {w.meaning}</Badge>)}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Modules */}
      <Card className="p-6">
        <div className="flex items-center justify-between">
          <Eyebrow>Módulos</Eyebrow>
          <Link to="/aprender" className="text-sm text-muted hover:text-beni">Todos →</Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
          {stats.modules.map((m) => (
            <Link key={m.module} to={`/aprender/${m.module}`} className="group">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium group-hover:text-beni">{MODULE_META[m.module].name}</span>
                <span className="text-xs tabular-nums text-muted">{m.completed}/{m.total}</span>
              </div>
              <Bar value={m.completed / Math.max(1, m.total)} className="mt-2" />
              {m.accuracy !== null && <p className="mt-1 text-[11px] text-muted">{m.accuracy}% de acerto</p>}
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
