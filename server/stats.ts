import { Router } from 'express';
import { z } from 'zod';
import { ALL_STUBS, MODULES } from '../content/curriculum.ts';
import { ACTIVITY_IDS, JLPT_LEVELS, type ActivityId, type JlptLevel, type ModuleId } from '../content/types.ts';
import type { Db } from './db.ts';
import { currentUser, ok, parseBody, route } from './http.ts';
import { MASTERED_STABILITY_DAYS } from './srs.ts';
import { addDays, computeStreak } from './time.ts';

/** Heartbeats are sent every ~30 s; cap each one so a stuck tab can't inflate time. */
const MAX_HEARTBEAT_SECONDS = 60;
const ACCURACY_WINDOW_DAYS = 14;

export interface ModuleStat {
  module: ModuleId;
  completed: number;
  total: number;
  accuracy: number | null;
  attempts: number;
}

export interface LearnerStats {
  today: string;
  streak: number;
  todaySeconds: number;
  todayByActivity: Partial<Record<ActivityId, number>>;
  goalMinutes: number;
  wordsLearned: number;
  kanjiMastered: number;
  kanjiSeen: number;
  kanaLearned: number;
  deckSize: number;
  dueNow: number;
  reviewsToday: number;
  lessonsCompleted: number;
  level: JlptLevel;
  levelProgress: number;
  overallProgress: number;
  modules: ModuleStat[];
  weakItems: { jp: string; meaning: string; lapses: number }[];
  recentMistakes: { prompt: string; given: string; module: string }[];
  history: { date: string; minutes: number }[];
}

function asLevel(value: string): JlptLevel {
  return (JLPT_LEVELS as readonly string[]).includes(value) ? (value as JlptLevel) : 'N5';
}

const scalar = (db: Db, sql: string, ...params: (string | number)[]): number => {
  const row = db.prepare(sql).get(...params) as Record<string, number | null> | undefined;
  return Number(row ? Object.values(row)[0] ?? 0 : 0);
};

export function computeLearnerStats(db: Db, userId: number, today: string): LearnerStats {
  const user = db.prepare('SELECT level, daily_goal_min FROM users WHERE id = ?').get(userId) as { level: string; daily_goal_min: number };
  const level = asLevel(user.level);

  const studyDays = new Set(
    (db.prepare(`SELECT local_date FROM study_log WHERE user_id = ? AND seconds > 0
                 UNION SELECT local_date FROM review_logs WHERE user_id = ?`).all(userId, userId) as { local_date: string }[])
      .map((r) => r.local_date),
  );

  const todayRows = db.prepare('SELECT activity, seconds FROM study_log WHERE user_id = ? AND local_date = ?').all(userId, today) as {
    activity: ActivityId; seconds: number;
  }[];
  const todayByActivity: Partial<Record<ActivityId, number>> = {};
  for (const r of todayRows) todayByActivity[r.activity] = r.seconds;

  const since = addDays(today, -29);
  const historyRows = db.prepare(`SELECT local_date, SUM(seconds) AS s FROM study_log
      WHERE user_id = ? AND local_date >= ? GROUP BY local_date`).all(userId, since) as { local_date: string; s: number }[];
  const historyMap = new Map(historyRows.map((r) => [r.local_date, r.s]));
  const history = Array.from({ length: 30 }, (_, i) => {
    const date = addDays(since, i);
    return { date, minutes: Math.round((historyMap.get(date) ?? 0) / 60) };
  });

  const completedRows = db.prepare('SELECT lesson_id, module, level FROM lesson_progress WHERE user_id = ? AND completed = 1').all(userId) as {
    lesson_id: string; module: ModuleId; level: JlptLevel;
  }[];
  const completedIds = new Set(completedRows.map((r) => r.lesson_id));

  const accuracyRows = db.prepare(`SELECT module, COUNT(*) AS n, SUM(correct) AS c FROM exercise_results
      WHERE user_id = ? AND local_date >= ? GROUP BY module`).all(userId, addDays(today, -ACCURACY_WINDOW_DAYS)) as {
    module: ModuleId; n: number; c: number;
  }[];
  const accuracyMap = new Map(accuracyRows.map((r) => [r.module, r]));

  const modules: ModuleStat[] = MODULES.map((m) => {
    const stubs = ALL_STUBS.filter((s) => s.module === m.id);
    const acc = accuracyMap.get(m.id);
    return {
      module: m.id,
      completed: stubs.filter((s) => completedIds.has(s.id)).length,
      total: stubs.length,
      accuracy: acc && acc.n > 0 ? Math.round((acc.c / acc.n) * 100) : null,
      attempts: acc?.n ?? 0,
    };
  });

  const levelStubs = ALL_STUBS.filter((s) => s.level === level);
  const levelProgress = levelStubs.length ? Math.round((levelStubs.filter((s) => completedIds.has(s.id)).length / levelStubs.length) * 100) : 0;
  const overallProgress = Math.round((completedIds.size / ALL_STUBS.length) * 100);

  const weakItems = (db.prepare(`SELECT payload, lapses FROM srs_cards WHERE user_id = ? AND lapses > 0
      ORDER BY lapses DESC, due_at LIMIT 8`).all(userId) as { payload: string; lapses: number }[]).map((r) => {
    const item = JSON.parse(r.payload) as { jp: string; meaning: string };
    return { jp: item.jp, meaning: item.meaning, lapses: r.lapses };
  });

  const recentMistakes = (db.prepare(`SELECT prompt, given_answer, module FROM exercise_results
      WHERE user_id = ? AND correct = 0 AND prompt IS NOT NULL ORDER BY id DESC LIMIT 8`).all(userId) as {
    prompt: string; given_answer: string | null; module: string;
  }[]).map((r) => ({ prompt: r.prompt, given: r.given_answer ?? '', module: r.module }));

  return {
    today,
    streak: computeStreak(studyDays, today),
    todaySeconds: todayRows.reduce((sum, r) => sum + r.seconds, 0),
    todayByActivity,
    goalMinutes: user.daily_goal_min,
    wordsLearned: scalar(db, "SELECT COUNT(*) FROM srs_cards WHERE user_id = ? AND kind IN ('vocab','phrase') AND reps > 0", userId),
    kanjiMastered: scalar(db, "SELECT COUNT(*) FROM srs_cards WHERE user_id = ? AND kind = 'kanji' AND stability >= ?", userId, MASTERED_STABILITY_DAYS),
    kanjiSeen: scalar(db, "SELECT COUNT(*) FROM srs_cards WHERE user_id = ? AND kind = 'kanji'", userId),
    kanaLearned: scalar(db, "SELECT COUNT(*) FROM srs_cards WHERE user_id = ? AND kind = 'kana' AND reps > 0", userId),
    deckSize: scalar(db, 'SELECT COUNT(*) FROM srs_cards WHERE user_id = ?', userId),
    dueNow: scalar(db, 'SELECT COUNT(*) FROM srs_cards WHERE user_id = ? AND (reps = 0 OR due_at <= ?)', userId, new Date().toISOString()),
    reviewsToday: scalar(db, 'SELECT COUNT(*) FROM review_logs WHERE user_id = ? AND local_date = ?', userId, today),
    lessonsCompleted: completedIds.size,
    level,
    levelProgress,
    overallProgress,
    modules,
    weakItems,
    recentMistakes,
    history,
  };
}

export function statsRouter(db: Db): Router {
  const router = Router();

  router.get('/stats', route((req, res) => {
    const user = currentUser(req);
    ok(res, computeLearnerStats(db, user.id, req.today));
  }));

  router.post('/study/heartbeat', route((req, res) => {
    const user = currentUser(req);
    const input = parseBody(z.object({
      activity: z.enum(ACTIVITY_IDS),
      seconds: z.number().int().min(1).max(MAX_HEARTBEAT_SECONDS),
    }), req.body);
    db.prepare(`INSERT INTO study_log (user_id, local_date, activity, seconds) VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, local_date, activity) DO UPDATE SET seconds = seconds + excluded.seconds`)
      .run(user.id, req.today, input.activity, input.seconds);
    ok(res, null);
  }));

  return router;
}
