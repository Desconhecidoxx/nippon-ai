import { Router } from 'express';
import { type Card, type Grade, Rating, createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs';
import { z } from 'zod';
import type { StudyItem } from '../content/types.ts';
import { type Db, transaction } from './db.ts';
import { HttpError, currentUser, ok, parseBody, route } from './http.ts';

/**
 * Spaced repetition backed by FSRS (Free Spaced Repetition Scheduler):
 * correct answers grow the interval, lapses shrink it.
 */

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));

/** Cards with stability above this many days count as "mastered". */
export const MASTERED_STABILITY_DAYS = 21;
const NEW_CARDS_PER_SESSION = 10;

export type ReviewRating = 1 | 2 | 3 | 4;

export function newCard(now: Date = new Date()): Card {
  return createEmptyCard(now);
}

export function serializeCard(card: Card): string {
  return JSON.stringify(card);
}

export function deserializeCard(raw: string): Card {
  const data = JSON.parse(raw) as Card & { due: string; last_review?: string };
  return { ...data, due: new Date(data.due), last_review: data.last_review ? new Date(data.last_review) : undefined };
}

/** Pure scheduling step: returns the updated card for a rating. */
export function applyRating(card: Card, rating: ReviewRating, now: Date = new Date()): Card {
  const grade = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy][rating - 1] as Grade;
  return scheduler.next(card, now, grade).card;
}

/** Preview of the next due date for each rating (shown on the buttons). */
export function previewIntervals(card: Card, now: Date = new Date()): Record<ReviewRating, string> {
  const preview = scheduler.repeat(card, now);
  const out = {} as Record<ReviewRating, string>;
  for (const r of [1, 2, 3, 4] as ReviewRating[]) {
    const grade = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy][r - 1] as Grade;
    out[r] = preview[grade].card.due.toISOString();
  }
  return out;
}

const itemSchema = z.object({
  key: z.string().min(1).max(200),
  kind: z.enum(['kana', 'kanji', 'vocab', 'phrase', 'grammar']),
  jp: z.string().min(1).max(200),
  reading: z.string().max(300).optional(),
  romaji: z.string().max(300).optional(),
  meaning: z.string().min(1).max(300),
  onyomi: z.string().max(100).optional(),
  kunyomi: z.string().max(100).optional(),
  note: z.string().max(500).optional(),
});

export function addItemsToDeck(db: Db, userId: number, items: StudyItem[], source: string): number {
  const insert = db.prepare(`
    INSERT INTO srs_cards (user_id, item_key, kind, payload, card, due_at, source)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_key) DO UPDATE SET payload = excluded.payload`);
  let added = 0;
  transaction(db, () => {
    const now = new Date();
    for (const item of items) {
      const card = newCard(now);
      const info = insert.run(userId, item.key, item.kind, JSON.stringify(item), serializeCard(card), card.due.toISOString(), source);
      added += Number(info.changes);
    }
  });
  return added;
}

/**
 * Marks an item as failed in an exercise: if it's in the deck it is rated
 * "Again" so the scheduler brings it back soon.
 */
export function registerMistake(db: Db, userId: number, itemKey: string, today: string): void {
  const row = db.prepare('SELECT card FROM srs_cards WHERE user_id = ? AND item_key = ?').get(userId, itemKey) as { card: string } | undefined;
  if (!row) return;
  const card = deserializeCard(row.card);
  if (card.reps === 0) return; // still new, nothing to reschedule
  saveReview(db, userId, itemKey, applyRating(card, 1), 1, today);
}

function saveReview(db: Db, userId: number, itemKey: string, card: Card, rating: ReviewRating, today: string): void {
  db.prepare(`UPDATE srs_cards SET card = ?, due_at = ?, stability = ?, reps = ?, lapses = ? WHERE user_id = ? AND item_key = ?`)
    .run(serializeCard(card), card.due.toISOString(), card.stability, card.reps, card.lapses, userId, itemKey);
  db.prepare('INSERT INTO review_logs (user_id, item_key, rating, reviewed_at, local_date) VALUES (?, ?, ?, ?, ?)')
    .run(userId, itemKey, rating, new Date().toISOString(), today);
}

interface CardRow { item_key: string; kind: string; payload: string; card: string; reps: number; lapses: number }

export function srsRouter(db: Db): Router {
  const router = Router();

  /** Today's review session: due cards first, then a few new ones. */
  router.get('/session', route((req, res) => {
    const user = currentUser(req);
    const nowIso = new Date().toISOString();
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const due = db.prepare(`SELECT item_key, kind, payload, card, reps, lapses FROM srs_cards
      WHERE user_id = ? AND reps > 0 AND due_at <= ? ORDER BY due_at LIMIT ?`).all(user.id, nowIso, limit) as unknown as CardRow[];
    const fresh = db.prepare(`SELECT item_key, kind, payload, card, reps, lapses FROM srs_cards
      WHERE user_id = ? AND reps = 0 ORDER BY id LIMIT ?`).all(user.id, NEW_CARDS_PER_SESSION) as unknown as CardRow[];
    const cards = [...due, ...fresh].map((r) => {
      const card = deserializeCard(r.card);
      return { item: JSON.parse(r.payload) as StudyItem, isNew: r.reps === 0, lapses: r.lapses, intervals: previewIntervals(card) };
    });
    ok(res, { cards, dueCount: due.length, newCount: fresh.length });
  }));

  router.post('/review', route((req, res) => {
    const user = currentUser(req);
    const input = parseBody(z.object({ itemKey: z.string().min(1).max(200), rating: z.number().int().min(1).max(4) }), req.body);
    const row = db.prepare('SELECT card FROM srs_cards WHERE user_id = ? AND item_key = ?').get(user.id, input.itemKey) as { card: string } | undefined;
    if (!row) throw new HttpError(404, 'Este item não está no seu baralho de revisão.', 'not_found');
    const next = applyRating(deserializeCard(row.card), input.rating as ReviewRating);
    saveReview(db, user.id, input.itemKey, next, input.rating as ReviewRating, req.today);
    ok(res, { due: next.due.toISOString(), stability: next.stability });
  }));

  router.post('/add', route((req, res) => {
    const user = currentUser(req);
    const input = parseBody(z.object({ items: z.array(itemSchema).min(1).max(100), source: z.string().max(60).default('manual') }), req.body);
    const added = addItemsToDeck(db, user.id, input.items as StudyItem[], input.source);
    ok(res, { added });
  }));

  router.get('/deck', route((req, res) => {
    const user = currentUser(req);
    const rows = db.prepare(`SELECT item_key, kind, payload, due_at, stability, reps, lapses FROM srs_cards
      WHERE user_id = ? ORDER BY due_at LIMIT 1000`).all(user.id) as unknown as (CardRow & { due_at: string; stability: number })[];
    ok(res, rows.map((r) => ({
      item: JSON.parse(r.payload) as StudyItem,
      due: r.due_at,
      stability: r.stability,
      reps: r.reps,
      lapses: r.lapses,
      mastered: r.stability >= MASTERED_STABILITY_DAYS,
    })));
  }));

  return router;
}
