import { useEffect } from 'react';
import type { ActivityId } from '../../content/types.ts';
import { api } from '../lib/api.ts';

const BEAT_MS = 30_000;
const IDLE_MS = 2 * 60_000;

/**
 * Tracks real study time for an activity: counts only while the tab is
 * visible and the student interacted in the last 2 minutes, and reports
 * it to the server every 30 seconds.
 */
export function useStudyTimer(activity: ActivityId | null): void {
  useEffect(() => {
    if (!activity) return;
    let lastInteraction = Date.now();
    let lastTick = Date.now();
    let pending = 0;

    const mark = () => { lastInteraction = Date.now(); };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));

    const accumulate = () => {
      const now = Date.now();
      const active = document.visibilityState === 'visible' && now - lastInteraction < IDLE_MS;
      if (active) pending += (now - lastTick) / 1000;
      lastTick = now;
    };
    const flush = () => {
      accumulate();
      const seconds = Math.min(60, Math.round(pending));
      if (seconds >= 1) {
        pending -= seconds;
        void api.post('/study/heartbeat', { activity, seconds }).catch(() => { pending += seconds; });
      }
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? flush() : (lastTick = Date.now()));

    const timer = window.setInterval(flush, BEAT_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  }, [activity]);
}
