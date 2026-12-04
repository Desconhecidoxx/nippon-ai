import { RotateCcw } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import type { KanaStroke } from '../../lib/kanaStrokes.ts';
import { type Point, matchStroke } from '../../lib/strokes.ts';
import { cx } from '../ui.tsx';

/**
 * A square where the student writes one kana with the finger (or mouse),
 * stroke by stroke in the official order. Each stroke is checked as soon as
 * the finger lifts: a right stroke snaps into its clean shape, a wrong one
 * fades out. After a few misses the pad shows how the stroke goes.
 *
 * - trace: the character is shown faintly and the next stroke is animated.
 * - memory: blank grid; the student writes from memory.
 */

export interface PadResult {
  misses: number;
  /** True when the pad had to show a stroke (the student did not know it). */
  hinted: boolean;
}

interface Props {
  strokes: KanaStroke[];
  mode: 'trace' | 'memory';
  label: string;
  onComplete: (result: PadResult) => void;
}

const GRID = 109;
const MISSES_BEFORE_HINT = { trace: 2, memory: 3 } as const;
const LENIENCY = { trace: 1, memory: 1.35 } as const;

const toPolyline = (pts: Point[]): string => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

export function WritingPad({ strokes, mode, label, onComplete }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [current, setCurrent] = useState(0);
  const [live, setLive] = useState<Point[] | null>(null);
  const [wrong, setWrong] = useState<{ pts: Point[]; id: number } | null>(null);
  const [missesHere, setMissesHere] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hintedAny, setHintedAny] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const done = current >= strokes.length;
  const showHint = !done && (mode === 'trace' || missesHere >= MISSES_BEFORE_HINT[mode]);

  const toGrid = (e: PointerEvent<SVGSVGElement>): Point => {
    const box = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * GRID, ((e.clientY - box.top) / box.height) * GRID];
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setLive([toGrid(e)]);
    setMessage(null);
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!live) return;
    const p = toGrid(e);
    const last = live[live.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 0.8) setLive([...live, p]);
  };

  const up = () => {
    if (!live) return;
    const drawn = live;
    setLive(null);
    const check = matchStroke(drawn, strokes[current].p, LENIENCY[mode]);
    if (check.ok) {
      const next = current + 1;
      setCurrent(next);
      setMissesHere(0);
      if (next >= strokes.length) onComplete({ misses, hinted: hintedAny });
      return;
    }
    const here = missesHere + 1;
    setMisses((m) => m + 1);
    setMissesHere(here);
    if (here >= MISSES_BEFORE_HINT[mode] && mode === 'memory') setHintedAny(true);
    setWrong({ pts: drawn, id: Date.now() });
    setMessage(check.reversed ? 'Direção invertida: comece pelo ponto vermelho.' : here >= MISSES_BEFORE_HINT[mode] ? 'Veja como é o traço e tente de novo.' : 'Quase! Tente esse traço de novo.');
  };

  const restart = () => {
    setCurrent(0);
    setMissesHere(0);
    setLive(null);
    setWrong(null);
    setMessage(null);
  };

  const next = strokes[current];

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${GRID} ${GRID}`}
        role="img"
        aria-label={`${label}${done ? ' — concluído' : ` — traço ${current + 1} de ${strokes.length}`}`}
        className={cx('aspect-square w-[min(78vw,320px)] touch-none select-none rounded-3xl border-2 bg-surface transition-colors', done ? 'border-ok/60' : 'border-line')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setLive(null)}
      >
        {/* guide grid */}
        <g stroke="rgb(var(--line))" strokeWidth="0.6" strokeDasharray="2 2">
          <line x1={GRID / 2} y1="4" x2={GRID / 2} y2={GRID - 4} />
          <line x1="4" y1={GRID / 2} x2={GRID - 4} y2={GRID / 2} />
        </g>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {mode === 'trace' && strokes.map((s, i) => <path key={i} d={s.d} stroke="rgb(var(--line))" strokeWidth="7" />)}
          {strokes.slice(0, current).map((s, i) => <path key={i} d={s.d} stroke="currentColor" strokeWidth="5.5" className="text-ink" />)}
          {showHint && next && <path key={`hint-${current}`} d={next.d} pathLength={1} stroke="rgb(var(--beni) / 0.45)" strokeWidth="6" className="animate-draw-loop" />}
          {wrong && <polyline key={wrong.id} points={toPolyline(wrong.pts)} stroke="rgb(var(--beni))" strokeWidth="5" className="animate-fade-out" />}
          {live && <polyline points={toPolyline(live)} stroke="rgb(var(--beni))" strokeWidth="5.5" />}
        </g>
        {showHint && next && (
          <circle cx={next.p[0][0]} cy={next.p[0][1]} r="3.6" fill="rgb(var(--beni))" className="pointer-events-none" />
        )}
      </svg>
      <div className="flex min-h-9 items-center gap-3">
        <p className={cx('text-sm', message ? 'text-beni' : 'text-muted')} aria-live="polite">
          {message ?? (done ? 'Muito bem!' : mode === 'trace' ? 'Siga o traço a partir do ponto vermelho.' : `Traço ${current + 1} de ${strokes.length}`)}
        </p>
        {current > 0 && !done && (
          <button type="button" onClick={restart} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink" aria-label="Recomeçar a letra">
            <RotateCcw className="size-3.5" /> Recomeçar
          </button>
        )}
      </div>
    </div>
  );
}
