/**
 * Extensible statistics model. A statistic is a pure function from a StatsContext to a
 * StatResult; renderers exist per result kind. New statistics only need a definition
 * (see registry.ts) – no UI changes.
 */
import type { Experience, ID, Membership, Person, Project, Template } from '@/domain/types';

export interface StatsContext {
  /** null = all projects */
  projectId: ID | null;
  persons: Person[];
  memberships: Membership[];
  experiences: Experience[];
  projects: Project[];
  /** Templates in scope (all, or those of the selected project) */
  templates: Template[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
  photoCount: number | null;
  now: Date;
}

export interface KpiItem {
  label: string;
  value: string;
  hint?: string;
}

export interface BarItem {
  key: string;
  label: string;
  value: number;
  /** Optional leading text such as a flag emoji */
  leading?: string;
  /** Optional link target */
  to?: string;
}

export interface ColumnView {
  id: string;
  label: string;
  items: { key: string; label: string; longLabel: string; value: number }[];
}

export type StatResult =
  | { kind: 'kpis'; items: KpiItem[] }
  | { kind: 'bars'; items: BarItem[]; unit: [singular: string, plural: string]; rest?: { label: string; value: number }; showPercent?: boolean }
  | { kind: 'columns'; views: ColumnView[]; unit: [singular: string, plural: string] }
  | { kind: 'summary'; items: KpiItem[] }
  | { kind: 'empty'; message: string };

export interface StatDefinition {
  id: string;
  title: string;
  description?: string;
  scopes: ('global' | 'project')[];
  compute: (ctx: StatsContext) => StatResult;
}

export interface ComputedStat {
  id: string;
  title: string;
  description?: string;
  result: StatResult;
}
