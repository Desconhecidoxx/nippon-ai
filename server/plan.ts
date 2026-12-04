import { Router } from 'express';
import { z } from 'zod';
import { ALL_STUBS } from '../content/curriculum.ts';
import { ACTIVITY_IDS, JLPT_LEVELS, type ActivityId, type ModuleId } from '../content/types.ts';
import type { Db } from './db.ts';
import type { AiClient } from './ai-types.ts';
import { HttpError, currentUser, ok, rateLimit, route } from './http.ts';
import { loadMemory } from './sensei.ts';
import { type LearnerStats, computeLearnerStats } from './stats.ts';

/**
 * Daily study plan. A rule-based planner always produces a plan from the
 * student's real data; the Sensei can then rewrite it (source = "ai").
 */

export interface PlanTask {
  activity: ActivityId;
  minutes: number;
  title: string;
  reason: string;
  link: string;
}

export interface DailyPlan {
  date: string;
  source: 'rules' | 'ai';
  tasks: PlanTask[];
}

const KANA_TOTAL = 80;
const LOW_ACCURACY = 70;

const LABEL: Record<ActivityId, string> = {
  hiragana: 'Hiragana', katakana: 'Katakana', kanji: 'Kanji', vocabulario: 'Vocabulário', gramatica: 'Gramática',
  leitura: 'Leitura', escuta: 'Escuta', pronuncia: 'Pronúncia', conversacao: 'Conversação', cotidiano: 'Japonês cotidiano',
  revisao: 'Revisão espaçada', sensei: 'Conversa com o Sensei',
};

/** First lesson not yet completed in a module, preferring the student's level. */
export function nextLessonLink(module: ModuleId, completed: ReadonlySet<string>, level: string): string {
  const levelIdx = JLPT_LEVELS.indexOf(level as (typeof JLPT_LEVELS)[number]);
  const stubs = ALL_STUBS.filter((s) => s.module === module && JLPT_LEVELS.indexOf(s.level) <= Math.max(levelIdx, 0))
    .sort((a, b) => JLPT_LEVELS.indexOf(b.level) - JLPT_LEVELS.indexOf(a.level) || a.order - b.order);
  const atLevel = stubs.filter((s) => s.level === level && !completed.has(s.id));
  const pending = atLevel[0] ?? stubs.find((s) => !completed.has(s.id));
  return pending ? `/aula/${pending.id}` : `/aprender/${module}`;
}

export function linkFor(activity: ActivityId, completed: ReadonlySet<string>, level: string): string {
  if (activity === 'revisao') return '/revisao';
  if (activity === 'sensei') return '/sensei';
  return nextLessonLink(activity, completed, level);
}

/** Splits `total` minutes by weights, each task at least `min` minutes. */
export function splitMinutes(total: number, weights: number[], min = 3): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => Math.max(min, Math.round((w / sum) * total)));
  let diff = total - raw.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0 && i < 100; i++) {
    const idx = i % raw.length;
    if (diff > 0) { raw[idx] += 1; diff -= 1; } else if (raw[idx] > min) { raw[idx] -= 1; diff += 1; }
  }
  return raw;
}

export function buildRulePlan(stats: LearnerStats, completed: ReadonlySet<string>): DailyPlan {
  const goal = Math.max(5, stats.goalMinutes);
  const tasks: Omit<PlanTask, 'minutes' | 'link'>[] = [];
  const weights: number[] = [];
  const acc = new Map(stats.modules.map((m) => [m.module, m.accuracy]));
  const weak = (m: ModuleId): boolean => (acc.get(m) ?? 100) < LOW_ACCURACY;

  if (stats.dueNow > 0) {
    tasks.push({ activity: 'revisao', title: `Revisar ${stats.dueNow} cartões`, reason: 'Revisões vencidas: fazê-las hoje evita esquecer o que já aprendeu.' });
    weights.push(Math.min(3, 1 + stats.dueNow / 20));
  }

  if (stats.kanaLearned < KANA_TOTAL * 0.6 && stats.level === 'N5') {
    const hiraDone = stats.modules.find((m) => m.module === 'hiragana');
    const script: ModuleId = hiraDone && hiraDone.completed >= hiraDone.total ? 'katakana' : 'hiragana';
    tasks.push({ activity: script, title: `Próxima aula de ${LABEL[script]}`, reason: 'Dominar o kana é a base para todo o resto.' });
    weights.push(3);
    tasks.push({ activity: 'cotidiano', title: 'Frases do dia a dia', reason: 'Já dá para usar frases prontas enquanto aprende a ler.' });
    weights.push(1.5);
  } else {
    const core: ModuleId[] = ['vocabulario', 'gramatica', 'kanji'];
    for (const m of core) {
      tasks.push({ activity: m, title: `Aula de ${LABEL[m]}`, reason: weak(m) ? `Sua precisão em ${LABEL[m].toLowerCase()} está abaixo de ${LOW_ACCURACY}%: vale reforçar.` : 'Avanço contínuo no conteúdo do seu nível.' });
      weights.push(weak(m) ? 2.5 : 2);
    }
    const skills: ModuleId[] = ['escuta', 'leitura', 'pronuncia'];
    const dayIdx = Number(stats.today.slice(-2)) % skills.length;
    const skill = skills.find((s) => weak(s)) ?? skills[dayIdx];
    tasks.push({ activity: skill, title: `Treino de ${LABEL[skill].toLowerCase()}`, reason: weak(skill) ? 'Habilidade com desempenho mais baixo.' : 'Rodízio diário de habilidades.' });
    weights.push(1.5);
  }

  tasks.push({ activity: 'sensei', title: 'Conversar com o Sensei', reason: 'Usar o japonês ativamente fixa o que você estudou.' });
  weights.push(2);

  const minutes = splitMinutes(goal, weights);
  return {
    date: stats.today,
    source: 'rules',
    tasks: tasks.map((t, i) => ({ ...t, minutes: minutes[i], link: linkFor(t.activity, completed, stats.level) })),
  };
}

const aiPlanSchema = z.object({
  tasks: z.array(z.object({
    activity: z.enum(ACTIVITY_IDS),
    minutes: z.number().int().min(2).max(90),
    title: z.string().min(1).max(80),
    reason: z.string().min(1).max(200),
  })).min(2).max(7),
});

const AI_PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    tasks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          activity: { type: 'STRING', enum: [...ACTIVITY_IDS] },
          minutes: { type: 'INTEGER' },
          title: { type: 'STRING' },
          reason: { type: 'STRING' },
        },
        required: ['activity', 'minutes', 'title', 'reason'],
      },
    },
  },
  required: ['tasks'],
};

export function planRouter(db: Db, ai: AiClient): Router {
  const router = Router();
  const aiLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, name: 'plan_ai' });

  const completedSet = (userId: number): Set<string> =>
    new Set((db.prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1').all(userId) as { lesson_id: string }[])
      .map((r) => r.lesson_id));

  function save(userId: number, plan: DailyPlan): void {
    db.prepare(`INSERT INTO daily_plans (user_id, local_date, plan, source) VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, local_date) DO UPDATE SET plan = excluded.plan, source = excluded.source, created_at = datetime('now')`)
      .run(userId, plan.date, JSON.stringify(plan.tasks), plan.source);
  }

  function withProgress(plan: DailyPlan, stats: LearnerStats) {
    return {
      ...plan,
      tasks: plan.tasks.map((t) => {
        const doneMinutes = Math.floor((stats.todayByActivity[t.activity] ?? 0) / 60);
        const reviewDone = t.activity === 'revisao' && stats.dueNow === 0 && stats.reviewsToday > 0;
        return { ...t, doneMinutes, done: reviewDone || doneMinutes >= t.minutes };
      }),
    };
  }

  router.get('/today', route((req, res) => {
    const user = currentUser(req);
    const stats = computeLearnerStats(db, user.id, req.today);
    const row = db.prepare('SELECT plan, source FROM daily_plans WHERE user_id = ? AND local_date = ?').get(user.id, req.today) as
      | { plan: string; source: 'rules' | 'ai' } | undefined;
    let plan: DailyPlan;
    if (row) {
      plan = { date: req.today, source: row.source, tasks: JSON.parse(row.plan) as PlanTask[] };
    } else {
      plan = buildRulePlan(stats, completedSet(user.id));
      save(user.id, plan);
    }
    ok(res, { ...withProgress(plan, stats), aiAvailable: ai.configured });
  }));

  router.post('/reset', route((req, res) => {
    const user = currentUser(req);
    const stats = computeLearnerStats(db, user.id, req.today);
    const plan = buildRulePlan(stats, completedSet(user.id));
    save(user.id, plan);
    ok(res, { ...withProgress(plan, stats), aiAvailable: ai.configured });
  }));

  router.post('/ai', aiLimiter, route(async (req, res) => {
    const user = currentUser(req);
    const stats = computeLearnerStats(db, user.id, req.today);
    const completed = completedSet(user.id);
    const base = buildRulePlan(stats, completed);
    const memory = loadMemory(db, user.id);
    const data = await ai.generateJson({
      system: 'Você é o Sensei AI, coordenador pedagógico de um aluno de japonês. Monte o plano de estudos de hoje. Responda só com JSON em português.',
      turns: [{
        role: 'user',
        text: [
          `Meta diária: ${stats.goalMinutes} minutos (a soma dos minutos deve ser exatamente essa).`,
          `Nível: ${stats.level}. Revisões pendentes: ${stats.dueNow}. Kana aprendidos: ${stats.kanaLearned}. Palavras: ${stats.wordsLearned}.`,
          `Precisão por módulo (14 dias): ${stats.modules.filter((m) => m.accuracy !== null).map((m) => `${m.module} ${m.accuracy}%`).join(', ') || 'sem dados'}.`,
          `Aulas concluídas por módulo: ${stats.modules.map((m) => `${m.module} ${m.completed}/${m.total}`).join(', ')}.`,
          `Itens mais esquecidos: ${stats.weakItems.map((w) => w.jp).join(', ') || 'nenhum'}.`,
          `Memória do Sensei: dificuldades = ${memory.weaknesses.join('; ') || 'n/d'}; próximo foco = ${memory.nextFocus.join('; ') || 'n/d'}.`,
          `Plano automático de referência: ${JSON.stringify(base.tasks.map(({ activity, minutes, title }) => ({ activity, minutes, title })))}.`,
          'Ajuste o plano ao desempenho: mais tempo onde há dificuldade, sempre inclua revisão se houver pendências.',
          `activity deve ser um destes: ${ACTIVITY_IDS.join(', ')}. reason explica em uma frase por que a tarefa está no plano.`,
        ].join('\n'),
      }],
      responseSchema: AI_PLAN_SCHEMA,
    }, aiPlanSchema);
    const total = data.tasks.reduce((s, t) => s + t.minutes, 0);
    if (total < stats.goalMinutes * 0.5 || total > stats.goalMinutes * 2) {
      throw new HttpError(502, 'O Sensei sugeriu um plano fora da sua meta diária. Tente novamente.', 'ai_bad_plan');
    }
    const plan: DailyPlan = {
      date: req.today,
      source: 'ai',
      tasks: data.tasks.map((t) => ({ ...t, link: linkFor(t.activity, completed, stats.level) })),
    };
    save(user.id, plan);
    ok(res, { ...withProgress(plan, stats), aiAvailable: true });
  }));

  return router;
}
