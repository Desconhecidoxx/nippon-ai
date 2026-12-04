import { AlertTriangle, Loader2, RotateCw } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const cx = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-beni text-white shadow-[0_8px_24px_-10px_rgb(var(--beni)/0.8)] hover:brightness-110 active:brightness-95',
  secondary: 'bg-surface-2 text-ink border border-line hover:border-ink/25',
  ghost: 'text-muted hover:text-ink hover:bg-surface-2',
  danger: 'bg-transparent text-beni border border-beni/40 hover:bg-beni/10',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  const sizes = { sm: 'h-9 px-3.5 text-sm gap-1.5', md: 'h-11 px-5 text-[15px] gap-2', lg: 'h-13 px-7 text-base gap-2.5' };
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center rounded-full font-medium transition-all duration-200 select-none',
        'disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98]',
        sizes[size], VARIANTS[variant], className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({ to, variant = 'primary', className, children, icon }: { to: string; variant?: Variant; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <Link to={to} className={cx('inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-all duration-200 active:scale-[0.98]', VARIANTS[variant], className)}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({ className, children, as: Tag = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return <Tag className={cx('card', className)}>{children}</Tag>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('text-[11px] font-semibold uppercase tracking-[0.18em] text-muted', className)}>{children}</p>;
}

export function PageHeader({ eyebrow, title, jp, children }: { eyebrow?: ReactNode; title: string; jp?: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 animate-rise">
      <div>
        {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
          {jp && <span lang="ja" className="ml-3 align-middle font-jp text-lg font-medium text-beni">{jp}</span>}
        </h1>
      </div>
      {children}
    </header>
  );
}

export function ProgressRing({ value, size = 120, stroke = 10, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--beni))" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, className, tone = 'beni' }: { value: number; className?: string; tone?: 'beni' | 'ok' | 'gold' }) {
  const color = { beni: 'bg-beni', ok: 'bg-ok', gold: 'bg-gold' }[tone];
  return (
    <div className={cx('h-1.5 overflow-hidden rounded-full bg-line', className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-full rounded-full transition-[width] duration-700', color)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'beni' | 'ok' | 'gold' }) {
  const tones = {
    neutral: 'bg-surface-2 text-muted border-line',
    beni: 'bg-beni/10 text-beni border-beni/25',
    ok: 'bg-ok/10 text-ok border-ok/25',
    gold: 'bg-gold/10 text-gold border-gold/30',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status">
      <div className="flex flex-col items-center gap-3 text-muted">
        <span lang="ja" className="font-display text-4xl text-beni animate-pulse">間</span>
        <span className="text-sm">{label}</span>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card mx-auto my-10 flex max-w-lg flex-col items-center gap-4 p-8 text-center">
      <AlertTriangle className="size-8 text-beni" />
      <p className="text-ink">{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry} icon={<RotateCw className="size-4" />}>Tentar de novo</Button>}
    </div>
  );
}

export function Notice({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warn' }) {
  return (
    <div className={cx('flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm', tone === 'warn' ? 'border-gold/40 bg-gold/10 text-ink' : 'border-line bg-surface-2 text-muted')}>
      {tone === 'warn' && <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />}
      <div>{children}</div>
    </div>
  );
}
