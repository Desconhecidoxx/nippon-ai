import { Router, type Response } from 'express';
import { z } from 'zod';
import type { Exercise } from '../content/exercise.ts';
import { findStaticLesson } from '../content/curriculum.ts';
import { type Db, parseJsonArray } from './db.ts';
import { keyVarFor } from './ai.ts';
import { notConfigured } from './ai-http.ts';
import type { AiClient, ChatTurn } from './ai-types.ts';
import { type AuthedUser, HttpError, currentUser, ok, parseBody, rateLimit, route } from './http.ts';
import { type LearnerStats, computeLearnerStats } from './stats.ts';

const HISTORY_TURNS = 30;
const MEMORY_UPDATE_EVERY = 6;

/* ── Learner memory ───────────────────────────────────────────────────── */

export interface LearnerMemory {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recurringMistakes: string[];
  topicsCovered: string[];
  nextFocus: string[];
}

export function loadMemory(db: Db, userId: number): LearnerMemory {
  const row = db.prepare('SELECT * FROM learner_memory WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  return {
    summary: typeof row?.summary === 'string' ? row.summary : '',
    strengths: parseJsonArray(row?.strengths),
    weaknesses: parseJsonArray(row?.weaknesses),
    recurringMistakes: parseJsonArray(row?.recurring_mistakes),
    topicsCovered: parseJsonArray(row?.topics_covered),
    nextFocus: parseJsonArray(row?.next_focus),
  };
}

const memorySchema = z.object({
  summary: z.string().max(1500),
  strengths: z.array(z.string().max(200)).max(10),
  weaknesses: z.array(z.string().max(200)).max(10),
  recurringMistakes: z.array(z.string().max(200)).max(10),
  topicsCovered: z.array(z.string().max(120)).max(30),
  nextFocus: z.array(z.string().max(200)).max(6),
});

const STR_ARR = { type: 'ARRAY', items: { type: 'STRING' } };
const MEMORY_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: { summary: { type: 'STRING' }, strengths: STR_ARR, weaknesses: STR_ARR, recurringMistakes: STR_ARR, topicsCovered: STR_ARR, nextFocus: STR_ARR },
  required: ['summary', 'strengths', 'weaknesses', 'recurringMistakes', 'topicsCovered', 'nextFocus'],
};

/* ── Prompt ───────────────────────────────────────────────────────────── */

const list = (items: string[]): string => (items.length ? items.map((i) => `- ${i}`).join('\n') : '- (ainda sem dados)');

export function buildSystemPrompt(user: AuthedUser, stats: LearnerStats, memory: LearnerMemory, opts: { voice: boolean; scenario?: string }): string {
  const accuracy = stats.modules
    .filter((m) => m.accuracy !== null)
    .map((m) => `${m.module}: ${m.accuracy}% (${m.attempts} respostas)`);
  const lines = [
    'Você é o Sensei AI do aplicativo NIPPON AI: um professor particular de japonês paciente, caloroso e exigente na medida certa.',
    'O aluno fala português do Brasil. Explique em português, mostre o japonês e adapte tudo ao nível dele.',
    '',
    '## Aluno',
    `Nome: ${user.name}. Nível JLPT atual: ${stats.level} (${stats.levelProgress}% do nível concluído).`,
    `Sequência: ${stats.streak} dia(s). Palavras aprendidas: ${stats.wordsLearned}. Kanji dominados: ${stats.kanjiMastered}. Kana aprendidos: ${stats.kanaLearned}.`,
    `Romaji: ${user.show_romaji ? 'mostrar romaji junto do japonês' : 'NÃO usar romaji, o aluno já lê kana'}.`,
    '',
    '## Desempenho recente (exercícios, 14 dias)',
    list(accuracy),
    '## Itens que o aluno mais esquece',
    list(stats.weakItems.map((w) => `${w.jp} = ${w.meaning} (errou ${w.lapses}x)`)),
    '## Erros recentes em exercícios',
    list(stats.recentMistakes.map((m) => `"${m.prompt}" → respondeu "${m.given}" (${m.module})`)),
    '',
    '## Memória de aprendizado (suas anotações de conversas anteriores)',
    memory.summary || '(primeira conversa: descubra o objetivo e o nível real do aluno)',
    'Pontos fortes:', list(memory.strengths),
    'Dificuldades:', list(memory.weaknesses),
    'Erros recorrentes:', list(memory.recurringMistakes),
    'Já estudado com você:', list(memory.topicsCovered.slice(-15)),
    'Próximo foco planejado:', list(memory.nextFocus),
    '',
    '## Como ensinar',
    '- Para iniciantes absolutos (N5 com pouco progresso), comece pelo hiragana e frases de sobrevivência, sempre com leitura em kana.',
    '- Ao corrigir o japonês do aluno: mostre a versão correta, explique o erro em uma frase e dê um exemplo novo.',
    '- Faça uma pergunta ou proponha uma mini tarefa no final de quase toda resposta, para manter o aluno praticando.',
    '- Quando pedirem exercícios, crie 3 a 5 itens numerados e corrija as respostas depois.',
    '- Use kanji do nível do aluno; para kanji acima do nível, coloque a leitura entre parênteses.',
    '- Retome as dificuldades e os erros recorrentes acima de forma natural.',
    '- Nunca invente estatísticas do aluno além das fornecidas aqui.',
    '- Respostas objetivas: no máximo ~180 palavras, salvo quando o aluno pedir uma explicação longa.',
  ];
  if (opts.voice) {
    lines.push(
      '',
      '## Modo conversa por voz (ATIVO)',
      'Sua resposta será lida em voz alta por síntese de voz. Responda em 1 a 3 frases curtas, sem markdown, sem listas, sem romaji e sem emojis.',
      'Fale principalmente em japonês simples do nível do aluno; acrescente uma tradução curta em português quando ajudar.',
      'O texto do aluno vem de reconhecimento de voz e pode ter erros de transcrição: interprete com bom senso.',
    );
  }
  if (opts.scenario) {
    lines.push('', '## Role-play', opts.scenario, 'Mantenha o personagem, mas corrija erros importantes entre colchetes [correção: ...] em português.');
  }
  return lines.join('\n');
}

/** Gemini expects alternating roles that end with the user; merge any repeats. */
export function normalizeTurns(turns: ChatTurn[]): ChatTurn[] {
  const merged: ChatTurn[] = [];
  for (const t of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === t.role) merged[merged.length - 1] = { role: t.role, text: `${last.text}\n\n${t.text}` };
    else merged.push(t);
  }
  while (merged.length && merged[0].role !== 'user') merged.shift();
  while (merged.length && merged[merged.length - 1].role !== 'user') merged.pop();
  return merged;
}

/* ── Sensei exercises ─────────────────────────────────────────────────── */

const EX_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    exercises: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['choice', 'arrange', 'type'] },
          prompt: { type: 'STRING' },
          jp: { type: 'STRING' },
          options: STR_ARR,
          answer: { type: 'INTEGER' },
          parts: STR_ARR,
          sentence: { type: 'STRING' },
          accepted: STR_ARR,
          explanation: { type: 'STRING' },
        },
        required: ['kind', 'prompt', 'explanation'],
      },
    },
  },
  required: ['title', 'exercises'],
};

const rawExerciseSchema = z.object({
  kind: z.enum(['choice', 'arrange', 'type']),
  prompt: z.string().min(1),
  jp: z.string().optional(),
  options: z.array(z.string()).optional(),
  answer: z.number().int().optional(),
  parts: z.array(z.string()).optional(),
  sentence: z.string().optional(),
  accepted: z.array(z.string()).optional(),
  explanation: z.string(),
});
const exerciseSetSchema = z.object({ title: z.string(), exercises: z.array(rawExerciseSchema).min(1).max(12) });

/** Converts the model output into renderable exercises, dropping malformed ones. */
export function toExercises(raw: z.infer<typeof rawExerciseSchema>[]): Exercise[] {
  const out: Exercise[] = [];
  for (const r of raw) {
    if (r.kind === 'choice' && r.options && r.options.length >= 2 && r.answer !== undefined && r.answer >= 0 && r.answer < r.options.length) {
      out.push({ type: 'choice', variant: 'meaning', prompt: r.prompt, jp: r.jp || undefined, options: r.options, answer: r.answer, explanation: r.explanation });
    } else if (r.kind === 'arrange' && r.parts && r.parts.length >= 2 && r.sentence && r.parts.join('') === r.sentence) {
      out.push({ type: 'arrange', prompt: r.prompt, parts: r.parts, answer: r.sentence, explanation: r.explanation });
    } else if (r.kind === 'type' && r.accepted && r.accepted.length > 0) {
      out.push({ type: 'type', prompt: r.prompt, jp: r.jp || undefined, accepted: r.accepted, kana: true, explanation: r.explanation });
    }
  }
  return out;
}

/* ── Router ───────────────────────────────────────────────────────────── */

interface MessageRow { id: number; role: 'user' | 'model'; content: string; via_voice: number; created_at: string }

function sse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function senseiRouter(db: Db, ai: AiClient): Router {
  const router = Router();
  const chatLimiter = rateLimit({ windowMs: 60 * 1000, max: 15, name: 'sensei' });
  const exLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 40, name: 'sensei_ex' });

  function ownConversation(userId: number, id: number): { id: number; scenario: string | null } {
    const row = db.prepare('SELECT id, scenario FROM conversations WHERE id = ? AND user_id = ?').get(id, userId) as
      | { id: number; scenario: string | null } | undefined;
    if (!row) throw new HttpError(404, 'Conversa não encontrada.', 'not_found');
    return row;
  }

  async function updateMemory(userId: number, conversationId: number): Promise<void> {
    const memory = loadMemory(db, userId);
    const recent = (db.prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 20')
      .all(conversationId) as { role: string; content: string }[]).reverse();
    const transcript = recent.map((m) => `${m.role === 'user' ? 'ALUNO' : 'SENSEI'}: ${m.content}`).join('\n');
    const next = await ai.generateJson({
      system: 'Você mantém a ficha pedagógica de um aluno de japonês. Atualize a ficha com base na conversa. Seja específico (cite estruturas e palavras). Responda só com JSON, em português.',
      turns: [{ role: 'user', text: `FICHA ATUAL:\n${JSON.stringify(memory)}\n\nCONVERSA RECENTE:\n${transcript}\n\nDevolva a ficha atualizada, mesclando o que já existia com o que foi observado agora.` }],
      responseSchema: MEMORY_RESPONSE_SCHEMA,
    }, memorySchema);
    db.prepare(`UPDATE learner_memory SET summary = ?, strengths = ?, weaknesses = ?, recurring_mistakes = ?, topics_covered = ?,
        next_focus = ?, messages_since = 0, updated_at = datetime('now') WHERE user_id = ?`)
      .run(next.summary, JSON.stringify(next.strengths), JSON.stringify(next.weaknesses), JSON.stringify(next.recurringMistakes),
        JSON.stringify(next.topicsCovered), JSON.stringify(next.nextFocus), userId);
  }

  router.get('/status', route((req, res) => {
    currentUser(req);
    ok(res, { configured: ai.configured, model: ai.model, provider: ai.provider, keyVar: keyVarFor(ai) });
  }));

  router.get('/memory', route((req, res) => {
    const user = currentUser(req);
    ok(res, loadMemory(db, user.id));
  }));

  router.get('/conversations', route((req, res) => {
    const user = currentUser(req);
    const rows = db.prepare(`SELECT c.id, c.title, c.scenario IS NOT NULL AS roleplay, c.updated_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS messages
      FROM conversations c WHERE c.user_id = ? ORDER BY c.updated_at DESC LIMIT 100`).all(user.id);
    ok(res, rows);
  }));

  router.get('/conversations/:id', route((req, res) => {
    const user = currentUser(req);
    const conv = ownConversation(user.id, Number(req.params.id));
    const messages = db.prepare('SELECT id, role, content, via_voice, created_at FROM messages WHERE conversation_id = ? ORDER BY id')
      .all(conv.id) as unknown as MessageRow[];
    ok(res, { id: conv.id, roleplay: conv.scenario !== null, messages });
  }));

  router.delete('/conversations/:id', route((req, res) => {
    const user = currentUser(req);
    const conv = ownConversation(user.id, Number(req.params.id));
    db.prepare('DELETE FROM conversations WHERE id = ?').run(conv.id);
    ok(res, null);
  }));

  const chatSchema = z.object({
    conversationId: z.number().int().positive().optional(),
    message: z.string().trim().min(1, 'escreva uma mensagem').max(2000),
    viaVoice: z.boolean().default(false),
    lessonId: z.string().max(120).optional(),
  });

  router.post('/chat', chatLimiter, route(async (req, res) => {
    const user = currentUser(req);
    const input = parseBody(chatSchema, req.body);
    if (!ai.configured) throw notConfigured(keyVarFor(ai));

    let conversationId: number;
    let scenario: string | undefined;
    if (input.conversationId) {
      const conv = ownConversation(user.id, input.conversationId);
      conversationId = conv.id;
      scenario = conv.scenario ?? undefined;
    } else {
      const lesson = input.lessonId ? findStaticLesson(input.lessonId) : undefined;
      scenario = lesson?.scenario;
      const title = lesson ? `Role-play: ${lesson.title}` : input.message.slice(0, 60);
      conversationId = Number(db.prepare('INSERT INTO conversations (user_id, title, scenario) VALUES (?, ?, ?)')
        .run(user.id, title, scenario ?? null).lastInsertRowid);
    }

    db.prepare('INSERT INTO messages (conversation_id, role, content, via_voice) VALUES (?, ?, ?, ?)')
      .run(conversationId, 'user', input.message, input.viaVoice ? 1 : 0);

    const history = (db.prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT ?')
      .all(conversationId, HISTORY_TURNS) as { role: 'user' | 'model'; content: string }[])
      .reverse()
      .map((m) => ({ role: m.role, text: m.content }));

    const stats = computeLearnerStats(db, user.id, req.today);
    const system = buildSystemPrompt(user, stats, loadMemory(db, user.id), { voice: input.viaVoice, scenario });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    sse(res, 'meta', { conversationId });

    const abort = new AbortController();
    res.on('close', () => { if (!res.writableEnded) abort.abort(); });

    try {
      const full = await ai.stream({ system, turns: normalizeTurns(history), maxOutputTokens: input.viaVoice ? 512 : 2048 },
        (delta) => sse(res, 'delta', { text: delta }), abort.signal);
      const messageId = Number(db.prepare('INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)')
        .run(conversationId, 'model', full).lastInsertRowid);
      db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conversationId);
      sse(res, 'done', { messageId });
    } catch (error) {
      const message = error instanceof HttpError ? error.message : 'Não foi possível obter a resposta do Sensei.';
      if (!(error instanceof HttpError)) console.error('[sensei] chat failed:', error);
      sse(res, 'error', { error: message });
    } finally {
      res.end();
    }

    const counter = db.prepare('UPDATE learner_memory SET messages_since = messages_since + 1 WHERE user_id = ? RETURNING messages_since')
      .get(user.id) as { messages_since: number } | undefined;
    if (counter && counter.messages_since >= MEMORY_UPDATE_EVERY) {
      updateMemory(user.id, conversationId).catch((error) => console.error('[sensei] memory update failed:', error instanceof Error ? error.message : error));
    }
  }));

  router.post('/exercises', exLimiter, route(async (req, res) => {
    const user = currentUser(req);
    const input = parseBody(z.object({ focus: z.string().trim().max(200).optional(), count: z.number().int().min(3).max(10).default(6) }), req.body);
    const stats = computeLearnerStats(db, user.id, req.today);
    const memory = loadMemory(db, user.id);
    const focus = input.focus || [...memory.nextFocus, ...memory.weaknesses].slice(0, 3).join('; ') || 'revisão geral do nível';
    const set = await ai.generateJson({
      system: buildSystemPrompt(user, stats, memory, { voice: false }),
      turns: [{
        role: 'user',
        text: [
          `Crie ${input.count} exercícios personalizados para mim. Foco: ${focus}.`,
          'Misture os tipos: "choice" (options com 4 alternativas e answer = índice correto),',
          '"arrange" (parts = blocos embaralháveis que, concatenados, formam exatamente sentence) e',
          '"type" (o aluno digita a resposta em japonês; accepted = respostas aceitas em kana e com kanji).',
          'prompt e explanation em português. jp = texto japonês exibido no enunciado, quando houver.',
          'Use os itens que eu mais esqueço e meus erros recentes quando fizer sentido.',
        ].join('\n'),
      }],
      responseSchema: EX_RESPONSE_SCHEMA,
    }, exerciseSetSchema);
    const exercises = toExercises(set.exercises);
    if (exercises.length === 0) throw new HttpError(502, 'O Sensei não conseguiu montar exercícios válidos. Tente novamente.', 'ai_bad_shape');
    ok(res, { title: set.title, focus, exercises });
  }));

  return router;
}
