// Type-only imports from the server: erased at build time, so no server code ships to the browser.
import type { LearnerStats } from '../../server/stats.ts';
import type { PlanTask } from '../../server/plan.ts';
import type { LessonStub, ModuleInfo } from '../../content/types.ts';

export type Stats = LearnerStats;

export interface PlanTaskView extends PlanTask {
  doneMinutes: number;
  done: boolean;
}

export interface PlanView {
  date: string;
  source: 'rules' | 'ai';
  tasks: PlanTaskView[];
  aiAvailable: boolean;
}

export interface ModuleSummary extends ModuleInfo {
  total: number;
  completed: number;
}

export interface LessonListItem extends LessonStub {
  ready: boolean;
  bestScore: number | null;
  completed: boolean;
  attempts: number;
}

export interface ModuleDetail {
  module: ModuleInfo;
  lessons: LessonListItem[];
  aiAvailable: boolean;
}
