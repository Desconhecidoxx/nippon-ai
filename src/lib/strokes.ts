/**
 * Geometry for writing kana by hand: sampling KanjiVG stroke paths and
 * checking a stroke drawn by the student against the expected one.
 * All coordinates use KanjiVG's 109×109 grid.
 */

export type Point = [number, number];

/** Points sampled per stroke, for both the expected and the drawn stroke. */
export const SAMPLES = 24;

const NUMBER = /-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;

/** Turns an SVG path (M, L, H, V, C, S, Z — absolute or relative) into a polyline. */
export function flattenPath(d: string, stepsPerCurve = 16): Point[] {
  const out: Point[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrl: Point | null = null; // second control point of the previous cubic, for S
  const cubic = (c1: Point, c2: Point, end: Point) => {
    const from: Point = [x, y];
    for (let i = 1; i <= stepsPerCurve; i++) {
      const t = i / stepsPerCurve;
      const u = 1 - t;
      out.push([
        u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
        u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
      ]);
    }
    [x, y] = end;
    lastCtrl = c2;
  };

  for (const [, cmd, args] of d.matchAll(/([MmLlHhVvCcSsZz])([^MmLlHhVvCcSsZz]*)/g)) {
    const n = (args.match(NUMBER) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    const ox = () => (rel ? x : 0);
    const oy = () => (rel ? y : 0);
    switch (cmd.toUpperCase()) {
      case 'M':
        for (let i = 0; i + 1 < n.length; i += 2) {
          [x, y] = [ox() + n[i], oy() + n[i + 1]];
          if (i === 0) [startX, startY] = [x, y];
          out.push([x, y]);
        }
        lastCtrl = null;
        break;
      case 'L':
        for (let i = 0; i + 1 < n.length; i += 2) {
          [x, y] = [ox() + n[i], oy() + n[i + 1]];
          out.push([x, y]);
        }
        lastCtrl = null;
        break;
      case 'H':
        for (const v of n) { x = ox() + v; out.push([x, y]); }
        lastCtrl = null;
        break;
      case 'V':
        for (const v of n) { y = oy() + v; out.push([x, y]); }
        lastCtrl = null;
        break;
      case 'C':
        for (let i = 0; i + 5 < n.length; i += 6) {
          const bx = ox();
          const by = oy();
          cubic([bx + n[i], by + n[i + 1]], [bx + n[i + 2], by + n[i + 3]], [bx + n[i + 4], by + n[i + 5]]);
        }
        break;
      case 'S':
        for (let i = 0; i + 3 < n.length; i += 4) {
          const bx = ox();
          const by = oy();
          const prev: Point | null = lastCtrl;
          const c1: Point = prev ? [2 * x - prev[0], 2 * y - prev[1]] : [x, y];
          cubic(c1, [bx + n[i], by + n[i + 1]], [bx + n[i + 2], by + n[i + 3]]);
        }
        break;
      case 'Z':
        [x, y] = [startX, startY];
        out.push([x, y]);
        lastCtrl = null;
        break;
    }
  }
  return out;
}

const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

/** Resamples a polyline to `n` points spaced evenly along its length. */
export function resample(points: Point[], n = SAMPLES): Point[] {
  if (points.length === 0) return [];
  const total = polylineLength(points);
  if (total === 0 || points.length === 1) return Array.from({ length: n }, () => [...points[0]] as Point);
  const step = total / (n - 1);
  const out: Point[] = [[...points[0]] as Point];
  let carried = 0;
  for (let i = 1; i < points.length && out.length < n; i++) {
    const [a, b] = [points[i - 1], points[i]];
    let seg = dist(a, b);
    let start = a;
    while (carried + seg >= step && out.length < n) {
      const t = (step - carried) / seg;
      const p: Point = [start[0] + (b[0] - start[0]) * t, start[1] + (b[1] - start[1]) * t];
      out.push(p);
      seg -= step - carried;
      start = p;
      carried = 0;
    }
    carried += seg;
  }
  while (out.length < n) out.push([...points[points.length - 1]] as Point);
  return out;
}

export const samplePath = (d: string, n = SAMPLES): Point[] => resample(flattenPath(d), n);

export interface StrokeCheck {
  ok: boolean;
  /** Right shape, drawn in the wrong direction. */
  reversed: boolean;
  /** Mean distance between the drawn and expected stroke, in grid units. */
  distance: number;
}

const meanDistance = (a: Point[], b: Point[]): number => a.reduce((sum, p, i) => sum + dist(p, b[i]), 0) / a.length;

/**
 * Compares a drawn stroke with the expected one. `leniency` > 1 accepts
 * looser strokes (used when writing from memory, without a guide).
 */
export function matchStroke(drawn: Point[], expected: Point[], leniency = 1): StrokeCheck {
  const expectedLen = polylineLength(expected);
  const drawnLen = polylineLength(drawn);
  const a = resample(drawn);
  const b = resample(expected);
  const forward = meanDistance(a, b);
  const backward = meanDistance([...a].reverse(), b);
  const tolerance = Math.min(26, 10 + 0.15 * expectedLen) * leniency;
  const ratio = drawnLen / Math.max(expectedLen, 1);
  const lengthOk = ratio <= 2.6 && (ratio >= 0.4 || drawnLen >= 4);
  const ok = lengthOk && forward <= tolerance && forward <= backward;
  return { ok, reversed: !ok && lengthOk && backward <= tolerance && backward < forward, distance: forward };
}
