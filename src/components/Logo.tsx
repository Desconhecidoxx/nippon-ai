import { cx } from './ui.tsx';

/** Hanko (seal) mark + wordmark. */
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-beni font-display text-[22px] font-extrabold text-white shadow-[inset_0_0_0_2px_rgb(255_255_255/0.18),0_6px_18px_-6px_rgb(var(--beni)/0.9)]"
        style={{ transform: 'rotate(-4deg)' }}
      >
        日
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[19px] font-extrabold tracking-[0.08em]">NIPPON<span className="text-beni"> AI</span></span>
          <span lang="ja" className="mt-1 block font-jp text-[10px] tracking-[0.4em] text-muted">日本語の先生</span>
        </span>
      )}
    </div>
  );
}
