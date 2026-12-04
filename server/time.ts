/**
 * Date helpers. Days are computed in the student's local time zone, which
 * the client sends as an offset in minutes (same sign as
 * Date.prototype.getTimezoneOffset, e.g. 180 for UTC-3).
 */

const MAX_OFFSET_MINUTES = 14 * 60;

export function parseTzOffset(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || Math.abs(n) > MAX_OFFSET_MINUTES) return 0;
  return Math.round(n);
}

/** Local calendar date (YYYY-MM-DD) for an instant and a tz offset. */
export function localDate(tzOffsetMinutes: number, at: Date = new Date()): string {
  const shifted = new Date(at.getTime() - tzOffsetMinutes * 60_000);
  return shifted.toISOString().slice(0, 10);
}

/** Adds whole days to a YYYY-MM-DD string. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Counts consecutive study days ending today (or yesterday, so the streak
 * isn't shown as broken before the student studies today).
 */
export function computeStreak(studyDates: ReadonlySet<string>, today: string): number {
  let cursor = studyDates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (studyDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
