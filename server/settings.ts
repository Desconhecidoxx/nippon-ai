import { Router } from 'express';
import { z } from 'zod';
import { JLPT_LEVELS } from '../content/types.ts';
import { GEMINI_VOICE_IDS } from '../content/voices.ts';
import type { Db } from './db.ts';
import { currentUser, ok, parseBody, route } from './http.ts';

const settingsSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  level: z.enum(JLPT_LEVELS).optional(),
  dailyGoalMin: z.number().int().min(5).max(240).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  showRomaji: z.boolean().optional(),
  voiceRate: z.number().min(0.5).max(1.5).optional(),
  voiceName: z.enum(GEMINI_VOICE_IDS).nullable().optional(),
  onboarded: z.boolean().optional(),
}).strict();

/** Maps validated fields to their columns; only whitelisted columns are ever written. */
const COLUMN: Record<keyof z.infer<typeof settingsSchema>, string> = {
  name: 'name', level: 'level', dailyGoalMin: 'daily_goal_min', theme: 'theme',
  showRomaji: 'show_romaji', voiceRate: 'voice_rate', voiceName: 'voice_name', onboarded: 'onboarded',
};

export function settingsRouter(db: Db): Router {
  const router = Router();

  router.put('/', route((req, res) => {
    const user = currentUser(req);
    const input = parseBody(settingsSchema, req.body);
    const entries = Object.entries(input).filter(([, v]) => v !== undefined) as [keyof typeof COLUMN, string | number | boolean | null][];
    if (entries.length > 0) {
      const sets = entries.map(([k]) => `${COLUMN[k]} = ?`).join(', ');
      const values = entries.map(([, v]) => (typeof v === 'boolean' ? (v ? 1 : 0) : v));
      db.prepare(`UPDATE users SET ${sets} WHERE id = ?`).run(...values, user.id);
    }
    // A changed goal or level invalidates today's automatic plan.
    if (input.dailyGoalMin !== undefined || input.level !== undefined) {
      db.prepare("DELETE FROM daily_plans WHERE user_id = ? AND local_date = ? AND source = 'rules'").run(user.id, req.today);
    }
    ok(res, null);
  }));

  router.post('/reset-memory', route((req, res) => {
    const user = currentUser(req);
    db.prepare(`UPDATE learner_memory SET summary = '', strengths = '[]', weaknesses = '[]', recurring_mistakes = '[]',
      topics_covered = '[]', next_focus = '[]', messages_since = 0 WHERE user_id = ?`).run(user.id);
    ok(res, null);
  }));

  router.delete('/account', route((req, res) => {
    const user = currentUser(req);
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    res.clearCookie('nippon_session', { path: '/' });
    ok(res, null);
  }));

  return router;
}
