import { db } from '@/db/database';
import {
  createExperience,
  decodeExperience,
  decodeExperiences,
  getExperience,
  sortExperiencesChronologically,
  updateExperience,
} from '@/db/repositories/experiences';
import { decodePerson } from '@/db/repositories/persons';
import { decodeProjects } from '@/db/repositories/projects';
import { decodePhoto, deletePhoto } from '@/db/repositories/photos';
import { decodeTemplate, indexTemplates } from '@/db/repositories/templates';
import { getCountry } from '@/lib/countries';
import { parseIsoDate } from '@/lib/format';
import { personDisplayName, type CustomValues, type Experience, type ExperienceData, type ID, type Person, type Photo, type Project, type Template } from '@/domain/types';
import { searchTextOf } from '@/domain/fields';
import { importPhotos } from './photos';

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export interface ExperienceIndex {
  experiences: Experience[];
  persons: Person[];
  projects: Project[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
  /** Templates keyed by `${projectId}:${kind}` */
  templates: Map<string, Template>;
}

/** Everything the timeline needs. All reads first, decoding afterwards (liveQuery safe). */
export async function loadExperienceIndex(): Promise<ExperienceIndex> {
  const [experienceRecords, links, personRecords, projectRecords, templateRecords] = await Promise.all([
    db.experiences.toArray(),
    db.experiencePersons.toArray(),
    db.persons.toArray(),
    db.projects.toArray(),
    db.templates.toArray(),
  ]);
  const [experiences, persons, projects, templates] = await Promise.all([
    decodeExperiences(experienceRecords, links),
    Promise.all(personRecords.map(decodePerson)),
    decodeProjects(projectRecords),
    Promise.all(templateRecords.map(decodeTemplate)),
  ]);
  return {
    experiences: sortExperiencesChronologically(experiences),
    persons: persons.sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de')),
    projects,
    personsById: new Map(persons.map((p) => [p.id, p])),
    projectsById: new Map(projects.map((p) => [p.id, p])),
    templates: indexTemplates(templates),
  };
}

export interface ExperienceDetail {
  experience: Experience;
  persons: Person[];
  project: Project | null;
  /** Ordered: the first photo is the cover. */
  photos: Photo[];
  /** Experience template of the project (if any). */
  template: Template | null;
}

/** Orders photos by the experience's photoIds; photos missing from that list are appended. */
export function orderPhotos(photos: Photo[], photoIds: ID[]): Photo[] {
  const position = new Map(photoIds.map((id, index) => [id, index]));
  return [...photos].sort(
    (a, b) => (position.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (position.get(b.id) ?? Number.MAX_SAFE_INTEGER) || a.createdAt - b.createdAt,
  );
}

export async function loadExperienceDetail(id: ID): Promise<ExperienceDetail | null> {
  const [record, links, photoRecords] = await Promise.all([
    db.experiences.get(id),
    db.experiencePersons.where('experienceId').equals(id).toArray(),
    db.photos.where('[ownerType+ownerId]').equals(['experience', id]).toArray(),
  ]);
  if (!record) return null;
  const [personRecords, projectRecords, templateRecords] = await Promise.all([
    db.persons.bulkGet(links.map((l) => l.personId)),
    record.projectId ? db.projects.where('id').equals(record.projectId).toArray() : Promise.resolve([]),
    record.projectId
      ? db.templates.where('[projectId+kind]').equals([record.projectId, 'experience']).toArray()
      : Promise.resolve([]),
  ]);
  const experience = await decodeExperience(record, links.map((l) => l.personId));
  const [persons, projects, photos, templates] = await Promise.all([
    Promise.all(personRecords.filter((p) => p !== undefined).map(decodePerson)),
    decodeProjects(projectRecords),
    Promise.all(photoRecords.map(decodePhoto)),
    Promise.all(templateRecords.map(decodeTemplate)),
  ]);
  return {
    experience,
    persons: persons.sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de')),
    project: projects[0] ?? null,
    photos: orderPhotos(photos, experience.photoIds),
    template: templates[0] ?? null,
  };
}

/** Cover photo id per experience (first entry of photoIds that still exists). */
export async function loadCoverPhotoIds(experiences: Experience[]): Promise<Map<ID, ID>> {
  const candidates = experiences.flatMap((e) => (e.photoIds[0] ? [e.photoIds[0]] : []));
  const existing = new Set((await db.photos.bulkGet(candidates)).filter(Boolean).map((p) => p!.id));
  const covers = new Map<ID, ID>();
  for (const e of experiences) {
    const first = e.photoIds.find((id) => existing.has(id));
    if (first) covers.set(e.id, first);
  }
  return covers;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export interface ExperienceFormInput {
  data: Omit<ExperienceData, 'photoIds' | 'customValues'>;
  projectId: ID | null;
  personIds: ID[];
  /** New files to import (appended after the existing photos). */
  newPhotos: File[];
  /** Existing photos that should be deleted. */
  removedPhotoIds: ID[];
  /** Custom field values (experience template); merged with existing values. */
  customValues?: CustomValues;
}

export function validateExperience(data: Pick<ExperienceData, 'title' | 'date' | 'time' | 'rating'>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.title.trim()) errors.title = 'Bitte gib dem Erlebnis einen Titel.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(parseIsoDate(data.date).getTime())) {
    errors.date = 'Bitte ein gültiges Datum wählen.';
  }
  if (data.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) errors.time = 'Bitte eine gültige Uhrzeit wählen.';
  if (data.rating !== null && (data.rating < 1 || data.rating > 5)) errors.rating = 'Bewertung muss zwischen 1 und 5 liegen.';
  return errors;
}

/** Creates or updates an experience including persons, project and photos. Returns its id. */
export async function saveExperience(experienceId: ID | null, input: ExperienceFormInput): Promise<ID> {
  const removed = new Set(input.removedPhotoIds);
  let id = experienceId;
  let photoIds: ID[] = [];

  if (id) {
    const current = await getExperience(id);
    if (!current) throw new Error('Erlebnis nicht gefunden');
    photoIds = current.photoIds.filter((pid) => !removed.has(pid));
    const customValues = { ...current.customValues, ...input.customValues };
    await updateExperience(id, { ...input.data, photoIds, customValues }, { projectId: input.projectId, personIds: input.personIds });
  } else {
    id = (
      await createExperience(
        { ...input.data, photoIds: [], customValues: input.customValues ?? {} },
        { projectId: input.projectId, personIds: input.personIds },
      )
    ).id;
  }

  if (input.newPhotos.length) {
    const imported = await importPhotos(input.newPhotos, 'experience', id);
    photoIds = [...photoIds, ...imported];
    await updateExperience(id, { photoIds });
  }
  for (const photoId of removed) await deletePhoto(photoId);
  return id;
}

export async function addExperiencePhotos(experienceId: ID, files: File[]): Promise<void> {
  const current = await getExperience(experienceId);
  if (!current) throw new Error('Erlebnis nicht gefunden');
  const imported = await importPhotos(files, 'experience', experienceId);
  await updateExperience(experienceId, { photoIds: [...current.photoIds, ...imported] });
}

export async function removeExperiencePhoto(experienceId: ID, photoId: ID): Promise<void> {
  const current = await getExperience(experienceId);
  if (current) await updateExperience(experienceId, { photoIds: current.photoIds.filter((id) => id !== photoId) });
  await deletePhoto(photoId);
}

/** Moves a photo to the given position (0 = cover). */
export async function moveExperiencePhoto(experienceId: ID, photoId: ID, toIndex: number): Promise<void> {
  const current = await getExperience(experienceId);
  if (!current) return;
  const ids = current.photoIds.filter((id) => id !== photoId);
  ids.splice(Math.max(0, Math.min(toIndex, ids.length)), 0, photoId);
  await updateExperience(experienceId, { photoIds: ids });
}

// ---------------------------------------------------------------------------
// Search, filter & grouping (pure)
// ---------------------------------------------------------------------------

export interface ExperienceFilters {
  query: string;
  projectId: ID | null;
  personId: ID | null;
  year: number | null;
  minRating: number | null;
  withPhotosOnly: boolean;
  sort: 'newest' | 'oldest';
}

export const EMPTY_FILTERS: ExperienceFilters = {
  query: '',
  projectId: null,
  personId: null,
  year: null,
  minRating: null,
  withPhotosOnly: false,
  sort: 'newest',
};

export function activeFilterCount(filters: ExperienceFilters): number {
  return [filters.projectId, filters.personId, filters.year, filters.minRating].filter((v) => v !== null).length + (filters.withPhotosOnly ? 1 : 0);
}

const normalize = (v: string) => v.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterExperiences(
  experiences: Experience[],
  filters: ExperienceFilters,
  lookup: { personsById: Map<ID, Person>; projectsById: Map<ID, Project>; templates?: Map<string, Template> },
): Experience[] {
  const terms = normalize(filters.query.trim()).split(/\s+/).filter(Boolean);
  const result = experiences.filter((e) => {
    if (filters.projectId && e.projectId !== filters.projectId) return false;
    if (filters.personId && !e.personIds.includes(filters.personId)) return false;
    if (filters.year && Number(e.date.slice(0, 4)) !== filters.year) return false;
    if (filters.minRating && (e.rating ?? 0) < filters.minRating) return false;
    if (filters.withPhotosOnly && e.photoIds.length === 0) return false;
    if (terms.length) {
      const haystack = normalize(
        [
          e.title,
          e.location,
          e.description,
          getCountry(e.countryCode)?.name ?? '',
          e.projectId ? (lookup.projectsById.get(e.projectId)?.name ?? '') : '',
          e.projectId ? searchTextOf(lookup.templates?.get(`${e.projectId}:experience`)?.fields ?? [], e.customValues) : '',
          ...e.personIds.map((id) => {
            const p = lookup.personsById.get(id);
            return p ? `${p.firstName} ${p.lastName} ${p.nickname}` : '';
          }),
        ].join(' '),
      );
      if (!terms.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });
  const sorted = sortExperiencesChronologically(result);
  return filters.sort === 'oldest' ? sorted.reverse() : sorted;
}

export interface MonthGroup {
  key: string; // YYYY-MM
  label: string;
  experiences: Experience[];
}

const monthLabel = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });

/** Groups an already sorted list by calendar month, keeping the order. */
export function groupByMonth(experiences: Experience[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const e of experiences) {
    const key = e.date.slice(0, 7);
    let group = groups.at(-1);
    if (!group || group.key !== key) {
      group = { key, label: monthLabel.format(parseIsoDate(`${key}-01`)), experiences: [] };
      groups.push(group);
    }
    group.experiences.push(e);
  }
  return groups;
}

export function availableYears(experiences: Experience[]): number[] {
  return [...new Set(experiences.map((e) => Number(e.date.slice(0, 4))))].sort((a, b) => b - a);
}
