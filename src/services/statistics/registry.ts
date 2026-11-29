import { db } from '@/db/database';
import { getCountry } from '@/lib/countries';
import { activeFields, isEmptyValue } from '@/domain/fields';
import { personDisplayName, type FieldDefinition, type ID, type Template } from '@/domain/types';
import { loadSearchData, type SearchData } from '../search';
import { countBy, countryLabel, fmt, isoDateOf, isValidIsoDate, monthlySeries, topWithRest, yearlySeries } from './compute';
import type { BarItem, ComputedStat, StatDefinition, StatResult, StatsContext } from './types';

const PERSONS: [string, string] = ['Person', 'Personen'];
const EXPERIENCES: [string, string] = ['Erlebnis', 'Erlebnisse'];
const TOP = 10;

/** Built-in statistics. Order = display order. Add new entries here. */
export const STATISTICS: StatDefinition[] = [
  {
    id: 'overview',
    title: 'Auf einen Blick',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const countries = new Set(ctx.persons.map((p) => p.countryCode).filter((c) => c && getCountry(c)));
      const rated = ctx.experiences.filter((e) => e.rating !== null);
      const linked = ctx.experiences.reduce((sum, e) => sum + e.personIds.filter((id) => ctx.personsById.has(id)).length, 0);
      return {
        kind: 'kpis',
        items: [
          { label: 'Personen', value: fmt(ctx.persons.length) },
          { label: 'Erlebnisse', value: fmt(ctx.experiences.length) },
          { label: 'Länder', value: fmt(countries.size) },
          ctx.projectId === null
            ? { label: 'Fotos', value: ctx.photoCount === null ? '–' : fmt(ctx.photoCount) }
            : { label: 'Ø Bewertung', value: rated.length ? fmt(rated.reduce((s, e) => s + (e.rating ?? 0), 0) / rated.length) : '–' },
          { label: 'Ø Erlebnisse je Person', value: ctx.persons.length ? fmt(linked / ctx.persons.length) : '–' },
          { label: 'Projekte', value: ctx.projectId === null ? fmt(ctx.projects.filter((p) => !p.archived).length) : '1' },
        ],
      };
    },
  },
  {
    id: 'experiences-over-time',
    title: 'Erlebnisse im Zeitverlauf',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const dates = ctx.experiences.map((e) => e.date).filter(isValidIsoDate);
      if (!dates.length) return { kind: 'empty', message: 'Noch keine Erlebnisse.' };
      return {
        kind: 'columns',
        unit: EXPERIENCES,
        views: [
          { id: 'months', label: '12 Monate', items: monthlySeries(dates, ctx.now) },
          { id: 'years', label: 'Jahre', items: yearlySeries(dates, ctx.now) },
        ],
      };
    },
  },
  {
    id: 'new-persons',
    title: 'Neue Personen',
    description: 'Nach Kennenlerndatum, sonst nach Erfassungsdatum.',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const dates = ctx.persons.map((p) => (isValidIsoDate(p.metDate) ? p.metDate : isoDateOf(p.createdAt)));
      if (!dates.length) return { kind: 'empty', message: 'Noch keine Personen.' };
      return {
        kind: 'columns',
        unit: PERSONS,
        views: [
          { id: 'months', label: '12 Monate', items: monthlySeries(dates, ctx.now) },
          { id: 'years', label: 'Jahre', items: yearlySeries(dates, ctx.now) },
        ],
      };
    },
  },
  {
    id: 'persons-by-country',
    title: 'Personen nach Ländern',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const counts = countBy(ctx.persons, (p) => (getCountry(p.countryCode) ? p.countryCode!.toUpperCase() : null));
      if (!counts.size) return { kind: 'empty', message: 'Noch keine Länder eingetragen.' };
      const { top, rest } = topWithRest(counts, TOP, countryLabel);
      const without = ctx.persons.length - [...counts.values()].reduce((a, b) => a + b, 0);
      return {
        kind: 'bars',
        unit: PERSONS,
        items: top.map(([code, value]) => ({ key: code, label: countryLabel(code), leading: getCountry(code)?.flag, value })),
        rest: rest ?? (without ? { label: 'ohne Land', value: without } : undefined),
      };
    },
  },
  {
    id: 'shared-experiences',
    title: 'Häufigste gemeinsame Erlebnisse',
    description: 'Mit wem du die meisten Erlebnisse geteilt hast.',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const counts = new Map<string, number>();
      for (const e of ctx.experiences) for (const id of e.personIds) if (ctx.personsById.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
      if (!counts.size) return { kind: 'empty', message: 'Noch keine Erlebnisse mit Personen.' };
      const label = (id: string) => personDisplayName(ctx.personsById.get(id)!);
      const { top } = topWithRest(counts, TOP, label);
      return { kind: 'bars', unit: EXPERIENCES, items: top.map(([id, value]) => ({ key: id, label: label(id), value, to: `/personen/${id}` })) };
    },
  },
  {
    id: 'ratings',
    title: 'Bewertungen',
    scopes: ['global', 'project'],
    compute: (ctx) => {
      const rated = ctx.experiences.filter((e) => e.rating !== null);
      if (!rated.length) return { kind: 'empty', message: 'Noch keine bewerteten Erlebnisse.' };
      const counts = countBy(rated, (e) => String(e.rating));
      return {
        kind: 'bars',
        unit: EXPERIENCES,
        showPercent: true,
        items: [5, 4, 3, 2, 1].map((n) => ({ key: String(n), label: `${'★'.repeat(n)}${'☆'.repeat(5 - n)}`, value: counts.get(String(n)) ?? 0 })),
      };
    },
  },
  {
    id: 'persons-by-project',
    title: 'Personen je Projekt',
    scopes: ['global'],
    compute: (ctx) => {
      const counts = countBy(ctx.memberships, (m) => (ctx.projectsById.get(m.projectId)?.archived === false ? m.projectId : null));
      if (!counts.size) return { kind: 'empty', message: 'Noch keine Projektzuordnungen.' };
      const label = (id: string) => ctx.projectsById.get(id)?.name ?? '';
      return {
        kind: 'bars',
        unit: PERSONS,
        items: topWithRest(counts, TOP, label).top.map(([id, value]) => ({ key: id, label: label(id), value, to: `/projekte/${id}` })),
      };
    },
  },
];

// ---------------------------------------------------------------------------
// Statistics generated from custom fields (select, boolean, rating, country, number)
// ---------------------------------------------------------------------------

function valuesOf(ctx: StatsContext, template: Template, field: FieldDefinition) {
  if (template.kind === 'person') {
    return ctx.memberships.filter((m) => m.projectId === template.projectId && ctx.personsById.has(m.personId)).map((m) => m.customValues[field.id]);
  }
  return ctx.experiences.filter((e) => e.projectId === template.projectId).map((e) => e.customValues[field.id]);
}

export function fieldStatistic(ctx: StatsContext, template: Template, field: FieldDefinition): StatResult | null {
  const values = valuesOf(ctx, template, field).filter((v) => !isEmptyValue(v));
  const unit: [string, string] = template.kind === 'person' ? PERSONS : EXPERIENCES;
  switch (field.type) {
    case 'singleSelect':
    case 'multiSelect': {
      const counts = new Map<string, number>();
      for (const v of values) for (const id of Array.isArray(v) ? v : [v as string]) counts.set(id, (counts.get(id) ?? 0) + 1);
      const options = field.options.filter((o) => !o.archived || counts.has(o.id));
      if (!values.length) return { kind: 'empty', message: 'Noch keine Werte erfasst.' };
      return {
        kind: 'bars',
        unit,
        showPercent: field.type === 'singleSelect',
        items: options
          .map((o): BarItem => ({ key: o.id, label: o.archived ? `${o.label} (archiviert)` : o.label, value: counts.get(o.id) ?? 0 }))
          .sort((a, b) => b.value - a.value),
      };
    }
    case 'boolean': {
      if (!values.length) return { kind: 'empty', message: 'Noch keine Werte erfasst.' };
      const yes = values.filter((v) => v === true).length;
      return { kind: 'bars', unit, showPercent: true, items: [{ key: 'yes', label: 'Ja', value: yes }, { key: 'no', label: 'Nein', value: values.length - yes }] };
    }
    case 'rating': {
      if (!values.length) return { kind: 'empty', message: 'Noch keine Werte erfasst.' };
      const counts = countBy(values, (v) => String(v));
      return { kind: 'bars', unit, showPercent: true, items: [5, 4, 3, 2, 1].map((n) => ({ key: String(n), label: '★'.repeat(n), value: counts.get(String(n)) ?? 0 })) };
    }
    case 'country': {
      const counts = countBy(values, (v) => (typeof v === 'string' && getCountry(v) ? v : null));
      if (!counts.size) return { kind: 'empty', message: 'Noch keine Werte erfasst.' };
      const { top, rest } = topWithRest(counts, TOP, countryLabel);
      return { kind: 'bars', unit, rest, items: top.map(([code, value]) => ({ key: code, label: countryLabel(code), leading: getCountry(code)?.flag, value })) };
    }
    case 'number': {
      const numbers = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      if (!numbers.length) return { kind: 'empty', message: 'Noch keine Werte erfasst.' };
      const sum = numbers.reduce((a, b) => a + b, 0);
      const sorted = [...numbers].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
      return {
        kind: 'summary',
        items: [
          { label: 'Anzahl', value: fmt(numbers.length) },
          { label: 'Summe', value: fmt(sum) },
          { label: 'Durchschnitt', value: fmt(sum / numbers.length) },
          { label: 'Median', value: fmt(median) },
          { label: 'Minimum', value: fmt(sorted[0]!) },
          { label: 'Maximum', value: fmt(sorted.at(-1)!) },
        ],
      };
    }
    default:
      return null; // free text, dates, contacts: no meaningful aggregate
  }
}

export function computeFieldStatistics(ctx: StatsContext): ComputedStat[] {
  const result: ComputedStat[] = [];
  for (const template of ctx.templates) {
    const project = ctx.projectsById.get(template.projectId);
    if (!project || (ctx.projectId === null && project.archived)) continue;
    for (const field of activeFields(template.fields)) {
      const stat = fieldStatistic(ctx, template, field);
      if (!stat) continue;
      result.push({
        id: `field:${template.id}:${field.id}`,
        title: field.label || 'Zusatzfeld',
        description: `${ctx.projectId === null ? `${project.name} · ` : ''}${template.kind === 'person' ? 'Personenfeld' : 'Erlebnisfeld'}`,
        result: stat,
      });
    }
  }
  return result;
}

export function computeStatistics(ctx: StatsContext): { builtIn: ComputedStat[]; fields: ComputedStat[] } {
  const scope = ctx.projectId === null ? 'global' : 'project';
  return {
    builtIn: STATISTICS.filter((s) => s.scopes.includes(scope)).map((s) => ({ id: s.id, title: s.title, description: s.description, result: s.compute(ctx) })),
    fields: computeFieldStatistics(ctx),
  };
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

export function buildStatsContext(data: SearchData, projectId: ID | null, photoCount: number | null, now = new Date()): StatsContext {
  if (projectId === null) {
    return {
      projectId,
      persons: data.persons,
      memberships: data.memberships,
      experiences: data.experiences,
      projects: data.projects,
      templates: [...data.templates.values()],
      personsById: data.personsById,
      projectsById: data.projectsById,
      photoCount,
      now,
    };
  }
  const memberships = data.memberships.filter((m) => m.projectId === projectId);
  const memberIds = new Set(memberships.map((m) => m.personId));
  const persons = data.persons.filter((p) => memberIds.has(p.id));
  return {
    projectId,
    persons,
    memberships,
    experiences: data.experiences.filter((e) => e.projectId === projectId),
    projects: data.projects.filter((p) => p.id === projectId),
    templates: [...data.templates.values()].filter((t) => t.projectId === projectId),
    // Persons of shared experiences who are not members still count as participants.
    personsById: data.personsById,
    projectsById: data.projectsById,
    photoCount: null,
    now,
  };
}

/** Loader for useLiveQuery: index-only count first, then decrypted data. */
export async function loadStatisticsData(): Promise<SearchData & { photoCount: number }> {
  const photoCount = await db.photos.count();
  return { ...(await loadSearchData()), photoCount };
}
