import { cx } from './ui.tsx';

/** Daily study minutes as bars, with the daily goal as a dashed line. */
export function StudyChart({ history, goal, className, height = 140 }: { history: { date: string; minutes: number }[]; goal: number; className?: string; height?: number }) {
  const max = Math.max(goal * 1.25, ...history.map((d) => d.minutes), 1);
  const goalY = (1 - goal / max) * 100;
  const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return (
    <figure className={cx('w-full', className)}>
      <div className="relative" style={{ height }}>
        <div className="absolute inset-x-0 border-t border-dashed border-gold/60" style={{ top: `${goalY}%` }} aria-hidden>
          <span className="absolute -top-5 right-0 text-[10px] text-gold">meta {goal} min</span>
        </div>
        <div className="flex h-full items-end gap-[3px]" role="img" aria-label={`Minutos estudados nos últimos ${history.length} dias`}>
          {history.map((d, i) => {
            const h = (d.minutes / max) * 100;
            const met = d.minutes >= goal;
            return (
              <div key={d.date} className="group relative flex h-full flex-1 items-end">
                <div
                  className={cx('w-full rounded-t-[3px] transition-all duration-500', d.minutes === 0 ? 'bg-line' : met ? 'bg-beni' : 'bg-beni/45', i === history.length - 1 && 'ring-1 ring-ink/30')}
                  style={{ height: d.minutes === 0 ? 3 : `${Math.max(4, h)}%`, transitionDelay: `${i * 12}ms` }}
                />
                <span className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] text-bg opacity-0 transition group-hover:opacity-100">
                  {fmt(d.date)} · {d.minutes} min
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between text-[10px] text-muted">
        <span>{fmt(history[0]?.date ?? '')}</span><span>hoje</span>
      </figcaption>
    </figure>
  );
}
