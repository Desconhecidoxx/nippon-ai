import { Router } from 'express';
import { z } from 'zod';
import { MODULES, findStaticLesson, findStub, stubsForModule } from '../content/curriculum.ts';
import { MODULE_IDS, type Lesson, type LessonStub, type ModuleId } from '../content/types.ts';
import { type Db, transaction } from './db.ts';
import type { AiClient } from './ai-types.ts';
import { HttpError, currentUser, ok, parseBody, rateLimit, route } from './http.ts';
import { addItemsToDeck, registerMistake } from './srs.ts';

export const PASS_SCORE = 70;

/* ── Schema for lessons written by Gemini ─────────────────────────────── */

const S = (type: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ type, ...extra });
const STR = S('STRING');
const STR_ARR = S('ARRAY', { items: STR });

const GEN_RESPONSE_SCHEMA = S('OBJECT', {
  properties: {
    explanation: S('ARRAY', { items: S('OBJECT', { properties: { heading: STR, body: STR_ARR }, required: ['heading', 'body'] }) }),
    items: S('ARRAY', {
      items: S('OBJECT', {
        properties: { jp: STR, reading: STR, romaji: STR, meaning: STR, onyomi: STR, kunyomi: STR, note: STR },
        required: ['jp', 'reading', 'romaji', 'meaning'],
      }),
    }),
    examples: S('ARRAY', {
      items: S('OBJECT', {
        properties: { jp: STR, reading: STR, romaji: STR, pt: STR, parts: STR_ARR, blank: STR, distractors: STR_ARR },
        required: ['jp', 'reading', 'romaji', 'pt', 'parts', 'blank', 'distractors'],
      }),
    }),
    reading: S('OBJECT', {
      properties: {
        title: STR, text: STR, reading: STR, translation: STR,
        questions: S('ARRAY', { items: S('OBJECT', { properties: { question: STR, options: STR_ARR, answer: S('INTEGER') }, required: ['question', 'options', 'answer'] }) }),
      },
    }),
    scenario: STR,
  },
  required: ['explanation', 'items', 'examples'],
});

const genLessonSchema = z.object({
  explanation: z.array(z.object({ heading: z.string(), body: z.array(z.string()).min(1) })).min(1).max(6),
  items: z.array(z.object({
    jp: z.string().min(1), reading: z.string().optional(), romaji: z.string().optional(), meaning: z.string().min(1),
    onyomi: z.string().optional(), kunyomi: z.string().optional(), note: z.string().optional(),
  })).min(1).max(16),
  examples: z.array(z.object({
    jp: z.string().min(1), reading: z.string().optional(), romaji: z.string().optional(), pt: z.string().min(1),
    parts: z.array(z.string()).optional(), blank: z.string().optional(), distractors: z.array(z.string()).optional(),
  })).min(2).max(10),
  reading: z.object({
    title: z.string(), text: z.string(), reading: z.string().optional(), translation: z.string(),
    questions: z.array(z.object({ question: z.string(), options: z.array(z.string()).min(2).max(5), answer: z.number().int().min(0) })),
  }).optional(),
  scenario: z.string().optional(),
});

const KIND_BY_MODULE: Record<ModuleId, Lesson['items'][number]['kind']> = {
  hiragana: 'kana', katakana: 'kana', kanji: 'kanji', vocabulario: 'vocab', gramatica: 'grammar',
  leitura: 'vocab', escuta: 'phrase', pronuncia: 'phrase', conversacao: 'phrase', cotidiano: 'phrase',
};

const MODULE_GUIDANCE: Partial<Record<ModuleId, string>> = {
  kanji: 'items: um por kanji, com onyomi (katakana), kunyomi (hiragana), meaning em português e note com uma palavra exemplo "palavra (leitura) — tradução". examples: uma frase curta por kanji.',
  vocabulario: 'items: 10 a 12 palavras com leitura e significado. examples: 5 frases usando as palavras.',
  gramatica: 'items: 1 item com o padrão gramatical em jp e o significado. explanation: 2-3 blocos claros com formação e nuances. examples: 6 frases variadas.',
  leitura: 'reading: texto original de 6 a 10 frases no nível pedido, com leitura em kana, tradução e 3 perguntas de compreensão em português (answer = índice correto). items: 5 palavras-chave do texto.',
  escuta: 'examples: 6 frases naturais para treino auditivo. items: as mesmas frases (jp, reading, romaji, meaning).',
  pronuncia: 'examples: 6 palavras ou frases curtas focadas no ponto de pronúncia. items: as mesmas.',
  conversacao: 'examples: diálogo modelo de 6 falas. items: as falas mais úteis. scenario: instrução curta de role-play para o Sensei.',
  cotidiano: 'examples: 6 expressões úteis com contexto. items: as mesmas expressões.',
};

function generationPrompt(stub: LessonStub): string {
  return [
    `Escreva uma aula de japonês do nível JLPT ${stub.level}, módulo "${stub.module}".`,
    `Título: ${stub.title}. Conteúdo obrigatório: ${stub.topic}.`,
    MODULE_GUIDANCE[stub.module] ?? '',
    'Regras: explicações em português do Brasil, didáticas e precisas. Japonês natural e correto para o nível.',
    'Cada exemplo deve ter: jp (com kanji do nível), reading (tudo em hiragana/katakana), romaji (Hepburn), pt (tradução),',
    'parts (a frase dividida em 2 a 5 blocos que, concatenados, formam exatamente jp), blank (um trecho de jp que é o ponto-chave)',
    'e distractors (3 alternativas erradas plausíveis para o blank).',
  ].join('\n');
}

/* ── Router ───────────────────────────────────────────────────────────── */

export function lessonsRouter(db: Db, ai: AiClient): Router {
  const router = Router();
  const inFlight = new Map<string, Promise<Lesson>>();
  const genLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 30, name: 'lesson_gen' });

  function loadGenerated(stub: LessonStub): Lesson | null {
    const row = db.prepare('SELECT content FROM generated_lessons WHERE lesson_id = ?').get(stub.id) as { content: string } | undefined;
    return row ? (JSON.parse(row.content) as Lesson) : null;
  }

  async function generate(stub: LessonStub): Promise<Lesson> {
    const data = await ai.generateJson({
      system: 'Você é um autor experiente de material didático de japonês para falantes de português. Responda somente com o JSON pedido.',
      turns: [{ role: 'user', text: generationPrompt(stub) }],
      responseSchema: GEN_RESPONSE_SCHEMA,
    }, genLessonSchema);
    const kind = KIND_BY_MODULE[stub.module];
    const lesson: Lesson = {
      id: stub.id, module: stub.module, level: stub.level, order: stub.order, title: stub.title,
      subtitle: stub.topic ?? stub.subtitle, estimatedMinutes: stub.estimatedMinutes, generated: true,
      explanation: data.explanation,
      items: data.items.map((it) => ({ ...it, key: `${kind}:${stub.level}:${it.jp}`, kind })),
      examples: data.examples.map((ex) => ({
        ...ex,
        // Drop fields the model got wrong rather than render broken exercises.
        parts: ex.parts && ex.parts.join('') === ex.jp ? ex.parts : undefined,
        blank: ex.blank && ex.jp.includes(ex.blank) ? ex.blank : undefined,
      })),
      reading: data.reading && data.reading.questions.every((q) => q.answer < q.options.length) ? data.reading : undefined,
      scenario: data.scenario,
    };
    db.prepare('INSERT OR REPLACE INTO generated_lessons (lesson_id, content, model) VALUES (?, ?, ?)')
      .run(stub.id, JSON.stringify(lesson), ai.model);
    return lesson;
  }

  async function resolveLesson(id: string, allowGenerate: boolean): Promise<Lesson> {
    const fixed = findStaticLesson(id);
    if (fixed) return fixed;
    const stub = findStub(id);
    if (!stub) throw new HttpError(404, 'Aula não encontrada.', 'not_found');
    const cached = loadGenerated(stub);
    if (cached) return cached;
    if (!allowGenerate) throw new HttpError(409, 'Esta aula ainda não foi gerada.', 'not_generated');
    let pending = inFlight.get(id);
    if (!pending) {
      pending = generate(stub).finally(() => inFlight.delete(id));
      inFlight.set(id, pending);
    }
    return pending;
  }

  router.get('/modules', route((req, res) => {
    const user = currentUser(req);
    const progress = db.prepare('SELECT module, COUNT(*) AS done FROM lesson_progress WHERE user_id = ? AND completed = 1 GROUP BY module')
      .all(user.id) as { module: ModuleId; done: number }[];
    const doneMap = new Map(progress.map((p) => [p.module, p.done]));
    ok(res, MODULES.map((m) => ({ ...m, total: stubsForModule(m.id).length, completed: doneMap.get(m.id) ?? 0 })));
  }));

  router.get('/modules/:module', route((req, res) => {
    const user = currentUser(req);
    const moduleId = z.enum(MODULE_IDS).safeParse(req.params.module);
    if (!moduleId.success) throw new HttpError(404, 'Módulo não encontrado.', 'not_found');
    const info = MODULES.find((m) => m.id === moduleId.data);
    const rows = db.prepare('SELECT lesson_id, best_score, completed, attempts FROM lesson_progress WHERE user_id = ? AND module = ?')
      .all(user.id, moduleId.data) as { lesson_id: string; best_score: number; completed: number; attempts: number }[];
    const map = new Map(rows.map((r) => [r.lesson_id, r]));
    const generatedIds = new Set((db.prepare('SELECT lesson_id FROM generated_lessons').all() as { lesson_id: string }[]).map((r) => r.lesson_id));
    const lessons = stubsForModule(moduleId.data).map((s) => ({
      ...s,
      ready: !s.generated || generatedIds.has(s.id),
      bestScore: map.get(s.id)?.best_score ?? null,
      completed: map.get(s.id)?.completed === 1,
      attempts: map.get(s.id)?.attempts ?? 0,
    }));
    ok(res, { module: info, lessons, aiAvailable: ai.configured });
  }));

  router.get('/lessons/:id', route(async (req, res) => {
    currentUser(req);
    ok(res, await resolveLesson(String(req.params.id), false));
  }));

  router.post('/lessons/:id/generate', genLimiter, route(async (req, res) => {
    currentUser(req);
    ok(res, await resolveLesson(String(req.params.id), true));
  }));

  const completeSchema = z.object({
    score: z.number().int().min(0).max(100),
    results: z.array(z.object({
      itemKey: z.string().max(200).optional(),
      type: z.string().min(1).max(40),
      prompt: z.string().max(300),
      given: z.string().max(300),
      correct: z.boolean(),
    })).max(100),
  });

  router.post('/lessons/:id/complete', route(async (req, res) => {
    const user = currentUser(req);
    const lesson = await resolveLesson(String(req.params.id), false);
    const input = parseBody(completeSchema, req.body);
    const passed = input.score >= PASS_SCORE;
    const validKeys = new Set(lesson.items.map((i) => i.key));
    let added = 0;
    transaction(db, () => {
      db.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, module, level, best_score, attempts, completed, updated_at)
        VALUES (?, ?, ?, ?, ?, 1, ?, datetime('now'))
        ON CONFLICT(user_id, lesson_id) DO UPDATE SET
          best_score = MAX(best_score, excluded.best_score), attempts = attempts + 1,
          completed = MAX(completed, excluded.completed), updated_at = datetime('now')`)
        .run(user.id, lesson.id, lesson.module, lesson.level, input.score, passed ? 1 : 0);
      const insert = db.prepare(`INSERT INTO exercise_results
        (user_id, module, lesson_id, item_key, exercise_type, prompt, given_answer, correct, local_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const r of input.results) {
        const key = r.itemKey && validKeys.has(r.itemKey) ? r.itemKey : null;
        insert.run(user.id, lesson.module, lesson.id, key, r.type, r.prompt, r.given, r.correct ? 1 : 0, req.today);
      }
    });
    added = addItemsToDeck(db, user.id, lesson.items, lesson.id);
    for (const r of input.results) {
      if (!r.correct && r.itemKey && validKeys.has(r.itemKey)) registerMistake(db, user.id, r.itemKey, req.today);
    }
    ok(res, { passed, score: input.score, addedToReview: added });
  }));

  /** Exercise results outside lessons (practice sessions, Sensei exercises). */
  router.post('/practice/results', route((req, res) => {
    const user = currentUser(req);
    const input = parseBody(z.object({
      module: z.enum([...MODULE_IDS, 'revisao', 'sensei'] as [string, ...string[]]),
      results: completeSchema.shape.results.min(1),
    }), req.body);
    transaction(db, () => {
      const insert = db.prepare(`INSERT INTO exercise_results
        (user_id, module, lesson_id, item_key, exercise_type, prompt, given_answer, correct, local_date)
        VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`);
      for (const r of input.results) {
        insert.run(user.id, input.module, r.itemKey ?? null, r.type, r.prompt, r.given, r.correct ? 1 : 0, req.today);
      }
    });
    ok(res, { saved: input.results.length });
  }));

  return router;
}
