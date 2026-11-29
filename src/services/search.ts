import { db } from '@/db/database';
import { decodeMembership, decodePerson } from '@/db/repositories/persons';
import { decodeProjects } from '@/db/repositories/projects';
import { decodeExperiences, sortExperiencesChronologically } from '@/db/repositories/experiences';
import { decodeTemplate, indexTemplates, templateKey } from '@/db/repositories/templates';
import { formatFieldValue, isEmptyValue, valueMatches } from '@/domain/fields';
import { getCountry } from '@/lib/countries';
import {
  personDisplayName,
  type ConsentStatus,
  type CustomValues,
  type Experience,
  type FieldDefinition,
  type ID,
  type Membership,
  type Person,
  type Project,
  type Template,
} from '@/domain/types';

export interface SearchData {
  persons: Person[];
  memberships: Membership[];
  projects: Project[];
  experiences: Experience[];
  templates: Map<string, Template>;
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
}

/** Loads and decrypts everything searchable. All reads happen before decoding. */
export async function loadSearchData(): Promise<SearchData> {
  const [personRecords, membershipRecords, projectRecords, experienceRecords, links, templateRecords] = await Promise.all([
    db.persons.toArray(),
    db.memberships.toArray(),
    db.projects.toArray(),
    db.experiences.toArray(),
    db.experiencePersons.toArray(),
    db.templates.toArray(),
  ]);
  const [persons, memberships, projects, experiences, templates] = await Promise.all([
    Promise.all(personRecords.map(decodePerson)),
    Promise.all(membershipRecords.map(decodeMembership)),
    decodeProjects(projectRecords),
    decodeExperiences(experienceRecords, links),
    Promise.all(templateRecords.map(decodeTemplate)),
  ]);
  return {
    persons,
    memberships,
    projects,
    experiences: sortExperiencesChronologically(experiences),
    templates: indexTemplates(templates),
    personsById: new Map(persons.map((p) => [p.id, p])),
    projectsById: new Map(projects.map((p) => [p.id, p])),
  };
}

export const normalizeSearch = (value: string) => value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function searchTerms(query: string): string[] {
  return normalizeSearch(query.trim()).split(/\s+/).filter(Boolean);
}

type Section = [label: string, text: string];

export interface SearchHit<T> {
  item: T;
  /** Labels of the sections that contain a search term, e.g. "Notizen" or a custom field name. */
  matchedIn: string[];
  score: number;
}

/** Every term must occur somewhere; sections containing a term are reported. */
export function matchSections(sections: Section[], terms: string[]): { matchedIn: string[]; score: number } | null {
  if (!terms.length) return null;
  const normalized = sections.filter(([, text]) => text).map(([label, text]) => [label, normalizeSearch(text)] as const);
  const all = normalized.map(([, t]) => t).join(' \u0000 ');
  if (!terms.every((term) => all.includes(term))) return null;
  const matchedIn = [...new Set(normalized.filter(([, t]) => terms.some((term) => t.includes(term))).map(([l]) => l))];
  // Matches in the first (primary) section rank higher, prefix matches even more.
  const primary = normalized[0]?.[1] ?? '';
  const score = terms.reduce((sum, term) => sum + (primary.startsWith(term) ? 3 : primary.includes(term) ? 2 : 1), 0);
  return { matchedIn, score };
}

function customSections(fields: FieldDefinition[], values: CustomValues): Section[] {
  // Archived fields are searched as well – their data still exists.
  return fields
    .filter((f) => !isEmptyValue(values[f.id]) && f.type !== 'boolean')
    .map((f) => [f.label || 'Zusatzfeld', formatFieldValue(f, values[f.id])] as Section);
}

function personSections(person: Person, memberships: Membership[], data: Pick<SearchData, 'templates' | 'projectsById'>): Section[] {
  const sections: Section[] = [
    ['Name', `${person.firstName} ${person.lastName}`],
    ['Spitzname', person.nickname],
    ['Land', getCountry(person.countryCode)?.name ?? ''],
    ['Wohnort', person.city],
    ['Kennenlernort', person.metPlace],
    ['Notizen', person.notes],
    ['E-Mail', person.email],
  ];
  for (const m of memberships) {
    const project = data.projectsById.get(m.projectId);
    sections.push(['Projekt', project?.name ?? '']);
    sections.push([`Projektnotiz${project ? ` · ${project.name}` : ''}`, m.notes]);
    sections.push(...customSections(data.templates.get(templateKey(m.projectId, 'person'))?.fields ?? [], m.customValues));
  }
  return sections;
}

function experienceSections(e: Experience, data: Pick<SearchData, 'templates' | 'projectsById' | 'personsById'>): Section[] {
  return [
    ['Titel', e.title],
    ['Ort', e.location],
    ['Land', getCountry(e.countryCode)?.name ?? ''],
    ['Beschreibung', e.description],
    ['Personen', e.personIds.map((id) => { const p = data.personsById.get(id); return p ? `${personDisplayName(p)} ${p.nickname}` : ''; }).join(' ')],
    ['Projekt', e.projectId ? (data.projectsById.get(e.projectId)?.name ?? '') : ''],
    ...(e.projectId ? customSections(data.templates.get(templateKey(e.projectId, 'experience'))?.fields ?? [], e.customValues) : []),
  ];
}

export interface SearchResults {
  persons: SearchHit<Person>[];
  experiences: SearchHit<Experience>[];
  projects: SearchHit<Project>[];
  total: number;
}

/** Global search across persons, experiences and projects (including custom fields and notes). */
export function searchAll(data: SearchData, query: string): SearchResults {
  const terms = searchTerms(query);
  const membershipsByPerson = new Map<ID, Membership[]>();
  for (const m of data.memberships) membershipsByPerson.set(m.personId, [...(membershipsByPerson.get(m.personId) ?? []), m]);

  const collect = <T,>(items: T[], sections: (item: T) => Section[], name: (item: T) => string): SearchHit<T>[] =>
    items
      .map((item) => {
        const match = matchSections(sections(item), terms);
        return match ? { item, ...match } : null;
      })
      .filter((hit): hit is SearchHit<T> => hit !== null)
      .sort((a, b) => b.score - a.score || name(a.item).localeCompare(name(b.item), 'de'));

  const persons = collect(data.persons, (p) => personSections(p, membershipsByPerson.get(p.id) ?? [], data), personDisplayName);
  const experiences = collect(data.experiences, (e) => experienceSections(e, data), (e) => e.title);
  const projects = collect(data.projects, (p) => [['Name', p.name], ['Beschreibung', p.description]], (p) => p.name);
  return { persons, experiences, projects, total: persons.length + experiences.length + projects.length };
}

// ---------------------------------------------------------------------------
// Person directory: combinable filters and sort orders
// ---------------------------------------------------------------------------

export type PersonSort = 'name' | 'updated' | 'created' | 'met';

export interface PersonFilters {
  query: string;
  projectId: ID | null;
  countryCode: string | null;
  consent: ConsentStatus | null;
  sort: PersonSort;
}

export const EMPTY_PERSON_FILTERS: PersonFilters = { query: '', projectId: null, countryCode: null, consent: null, sort: 'name' };

export function filterPersons(persons: Person[], filters: PersonFilters, data: Pick<SearchData, 'memberships' | 'templates' | 'projectsById'>): Person[] {
  const terms = searchTerms(filters.query);
  const membershipsByPerson = new Map<ID, Membership[]>();
  for (const m of data.memberships) membershipsByPerson.set(m.personId, [...(membershipsByPerson.get(m.personId) ?? []), m]);

  const result = persons.filter((p) => {
    const memberships = membershipsByPerson.get(p.id) ?? [];
    if (filters.projectId && !memberships.some((m) => m.projectId === filters.projectId)) return false;
    if (filters.countryCode && p.countryCode !== filters.countryCode) return false;
    if (filters.consent && p.consent !== filters.consent) return false;
    if (terms.length && !matchSections(personSections(p, memberships, data), terms)) return false;
    return true;
  });

  const byName = (a: Person, b: Person) => personDisplayName(a).localeCompare(personDisplayName(b), 'de');
  switch (filters.sort) {
    case 'updated':
      return result.sort((a, b) => b.updatedAt - a.updatedAt);
    case 'created':
      return result.sort((a, b) => b.createdAt - a.createdAt);
    case 'met':
      return result.sort((a, b) => (b.metDate ?? '').localeCompare(a.metDate ?? '') || byName(a, b));
    default:
      return result.sort(byName);
  }
}

/** Countries that occur among the persons (for filter pickers). */
export function countriesOf(persons: Person[]): string[] {
  return [...new Set(persons.map((p) => p.countryCode).filter((c): c is string => Boolean(c && getCountry(c))))].sort((a, b) =>
    (getCountry(a)?.name ?? a).localeCompare(getCountry(b)?.name ?? b, 'de'),
  );
}

// ---------------------------------------------------------------------------
// Project specific filtering by custom select/boolean fields
// ---------------------------------------------------------------------------

export interface FieldFilter {
  fieldId: ID;
  value: string | boolean;
}

export function matchesFieldFilters(fields: FieldDefinition[], values: CustomValues, filters: FieldFilter[]): boolean {
  return filters.every((filter) => {
    const field = fields.find((f) => f.id === filter.fieldId);
    return field ? valueMatches(field, values[field.id], filter.value) : true;
  });
}

// ---------------------------------------------------------------------------
// Project specific search, field filters and sorting
// ---------------------------------------------------------------------------

export interface ProjectContentFilters {
  query: string;
  fieldFilters: FieldFilter[];
  personSort: 'name' | 'added';
  experienceSort: 'newest' | 'oldest';
}

export const EMPTY_PROJECT_FILTERS: ProjectContentFilters = { query: '', fieldFilters: [], personSort: 'name', experienceSort: 'newest' };

interface ProjectContent {
  project: Project;
  persons: Person[];
  experiences: Experience[];
  personsById: Map<ID, Person>;
  membershipsByPerson: Map<ID, Membership>;
  personTemplate: Template | null;
  experienceTemplate: Template | null;
}

export function filterProjectPersons(content: ProjectContent, filters: ProjectContentFilters): Person[] {
  const terms = searchTerms(filters.query);
  const fields = content.personTemplate?.fields ?? [];
  const templates = new Map(content.personTemplate ? [[templateKey(content.project.id, 'person'), content.personTemplate]] : []);
  const projectsById = new Map([[content.project.id, content.project]]);
  const result = content.persons.filter((person) => {
    const membership = content.membershipsByPerson.get(person.id);
    if (!matchesFieldFilters(fields, membership?.customValues ?? {}, filters.fieldFilters.filter((f) => fields.some((d) => d.id === f.fieldId)))) return false;
    return !terms.length || matchSections(personSections(person, membership ? [membership] : [], { templates, projectsById }), terms) !== null;
  });
  if (filters.personSort === 'added') {
    const added = (p: Person) => content.membershipsByPerson.get(p.id)?.createdAt ?? 0;
    return result.sort((a, b) => added(b) - added(a));
  }
  return result.sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de'));
}

export function filterProjectExperiences(content: ProjectContent, filters: ProjectContentFilters): Experience[] {
  const fields = content.experienceTemplate?.fields ?? [];
  const templates = new Map(content.experienceTemplate ? [[templateKey(content.project.id, 'experience'), content.experienceTemplate]] : []);
  const relevant = filters.fieldFilters.filter((f) => fields.some((d) => d.id === f.fieldId));
  const terms = searchTerms(filters.query);
  const result = content.experiences.filter((e) => {
    if (!matchesFieldFilters(fields, e.customValues, relevant)) return false;
    return !terms.length || matchSections(experienceSections(e, { templates, projectsById: new Map([[content.project.id, content.project]]), personsById: content.personsById }), terms) !== null;
  });
  const sorted = sortExperiencesChronologically(result);
  return filters.experienceSort === 'oldest' ? sorted.reverse() : sorted;
}
