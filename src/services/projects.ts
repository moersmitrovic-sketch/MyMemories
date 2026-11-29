import { db } from '@/db/database';
import { decodeProject, decodeProjects, createProject, updateProject } from '@/db/repositories/projects';
import { decodeMembership, decodePerson } from '@/db/repositories/persons';
import { decodeTemplate } from '@/db/repositories/templates';
import { decodeExperiences, sortExperiencesChronologically } from '@/db/repositories/experiences';
import { deletePhoto } from '@/db/repositories/photos';
import { personDisplayName, type Experience, type ID, type Membership, type Person, type Project, type ProjectData, type Template } from '@/domain/types';
import { representedCountries } from './dashboard';
import { importPhotos } from './photos';

export interface ProjectCounts {
  project: Project;
  personCount: number;
  experienceCount: number;
}

export interface ProjectsOverview {
  active: ProjectCounts[];
  archived: ProjectCounts[];
}

export function countByProject(
  projects: Project[],
  memberships: { personId: ID; projectId: ID }[],
  experiences: { projectId: ID | null }[],
): ProjectCounts[] {
  const persons = new Map<ID, Set<ID>>();
  for (const m of memberships) {
    const set = persons.get(m.projectId) ?? new Set<ID>();
    set.add(m.personId);
    persons.set(m.projectId, set);
  }
  const exps = new Map<ID, number>();
  for (const e of experiences) if (e.projectId) exps.set(e.projectId, (exps.get(e.projectId) ?? 0) + 1);
  return projects.map((project) => ({
    project,
    personCount: persons.get(project.id)?.size ?? 0,
    experienceCount: exps.get(project.id) ?? 0,
  }));
}

/** All projects with counts. Only index fields of memberships/experiences are needed (no decryption). */
export async function loadProjectsOverview(): Promise<ProjectsOverview> {
  const [projectRecords, memberships, experiences] = await Promise.all([
    db.projects.toArray(),
    db.memberships.toArray(),
    db.experiences.toArray(),
  ]);
  const counts = countByProject(await decodeProjects(projectRecords), memberships, experiences);
  return {
    active: counts.filter((c) => !c.project.archived),
    archived: counts.filter((c) => c.project.archived),
  };
}

export interface ProjectDetail {
  project: Project;
  persons: Person[];
  experiences: Experience[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
  /** Project specific data per person (custom values, notes). */
  membershipsByPerson: Map<ID, Membership>;
  personTemplate: Template | null;
  experienceTemplate: Template | null;
  stats: { persons: number; experiences: number; countries: number; photos: number };
}

export async function loadProjectDetail(projectId: ID): Promise<ProjectDetail | null> {
  const record = await db.projects.get(projectId);
  if (!record) return null;
  const [membershipRecords, experienceRecords, templateRecords] = await Promise.all([
    db.memberships.where('projectId').equals(projectId).toArray(),
    db.experiences.where('projectId').equals(projectId).toArray(),
    db.templates.where('projectId').equals(projectId).toArray(),
  ]);
  const experienceIds = experienceRecords.map((e) => e.id);
  const links = await db.experiencePersons.where('experienceId').anyOf(experienceIds).toArray();
  const personIds = [...new Set([...membershipRecords.map((m) => m.personId), ...links.map((l) => l.personId)])];
  const [personRecords, photoCount] = await Promise.all([
    db.persons.bulkGet(personIds),
    db.photos
      .where('[ownerType+ownerId]')
      .anyOf(experienceIds.map((eid) => ['experience', eid]))
      .count(),
  ]);

  // Decoding happens only after all database reads (see AGENTS.md).
  const project = await decodeProject(record);
  const allPersons = await Promise.all(personRecords.filter((p) => p !== undefined).map(decodePerson));
  const memberIds = new Set(membershipRecords.map((m) => m.personId));
  const persons = allPersons
    .filter((p) => memberIds.has(p.id))
    .sort((a, b) => personDisplayName(a).localeCompare(personDisplayName(b), 'de'));
  const experiences = sortExperiencesChronologically(await decodeExperiences(experienceRecords, links));
  const memberships = await Promise.all(membershipRecords.map(decodeMembership));
  const templates = await Promise.all(templateRecords.map(decodeTemplate));

  return {
    project,
    persons,
    experiences,
    personsById: new Map(allPersons.map((p) => [p.id, p])),
    projectsById: new Map([[project.id, project]]),
    membershipsByPerson: new Map(memberships.map((m) => [m.personId, m])),
    personTemplate: templates.find((t) => t.kind === 'person') ?? null,
    experienceTemplate: templates.find((t) => t.kind === 'experience') ?? null,
    stats: {
      persons: persons.length,
      experiences: experiences.length,
      countries: representedCountries(persons).size,
      photos: photoCount,
    },
  };
}

export interface ProjectFormInput {
  data: Omit<ProjectData, 'coverPhotoId'>;
  /** undefined = keep, null = remove, File = replace */
  cover: File | null | undefined;
}

/** Creates or updates a project including its cover image. Returns the project id. */
export async function saveProject(projectId: ID | null, input: ProjectFormInput): Promise<ID> {
  const id = projectId ?? (await createProject({ ...input.data, coverPhotoId: null })).id;
  const current = projectId ? await db.projects.get(projectId).then((r) => (r ? decodeProject(r) : undefined)) : undefined;
  if (projectId && !current) throw new Error('Projekt nicht gefunden');

  let coverPhotoId = current?.coverPhotoId ?? null;
  if (input.cover !== undefined) {
    const previous = coverPhotoId;
    coverPhotoId = input.cover ? ((await importPhotos([input.cover], 'project', id))[0] ?? null) : null;
    if (previous && previous !== coverPhotoId) await deletePhoto(previous);
  }
  await updateProject(id, { ...input.data, coverPhotoId });
  return id;
}
