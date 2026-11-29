import { db } from '../database';
import type { ProjectRecord } from '../schema';
import { aadFor, getCodec } from '@/security/codec';
import { createId } from '@/lib/id';
import type { ID, Project, ProjectData } from '@/domain/types';
import { createEmptyTemplates } from './templates';
import { deletePhotosOfOwner } from './photos';

const TABLE = 'projects';

export async function decodeProject(record: ProjectRecord): Promise<Project> {
  const data = await getCodec().decode(record.payload, aadFor(TABLE, record.id));
  return {
    ...data,
    id: record.id,
    sortOrder: record.sortOrder,
    archived: record.archived === 1,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function decodeProjects(records: ProjectRecord[]): Promise<Project[]> {
  const projects = await Promise.all(records.map(decodeProject));
  return projects.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
}

export async function listProjects(options: { includeArchived?: boolean } = {}): Promise<Project[]> {
  const records = options.includeArchived
    ? await db.projects.toArray()
    : await db.projects.where('archived').equals(0).toArray();
  return decodeProjects(records);
}

export async function getProject(id: ID): Promise<Project | undefined> {
  const record = await db.projects.get(id);
  return record ? decodeProject(record) : undefined;
}

export async function createProject(data: ProjectData, now: number = Date.now()): Promise<Project> {
  const id = createId();
  const last = await db.projects.orderBy('sortOrder').last();
  const record: ProjectRecord = {
    id,
    sortOrder: (last?.sortOrder ?? -1) + 1,
    archived: 0,
    createdAt: now,
    updatedAt: now,
    payload: await getCodec().encode(data, aadFor(TABLE, id)),
  };
  const templates = await createEmptyTemplates(id, now);
  await db.transaction('rw', db.projects, db.templates, async () => {
    await db.projects.add(record);
    await db.templates.bulkAdd(templates);
  });
  return decodeProject(record);
}

export async function updateProject(id: ID, patch: Partial<ProjectData>): Promise<void> {
  const current = await getProject(id);
  if (!current) throw new Error('Projekt nicht gefunden');
  const { id: _id, sortOrder: _s, archived: _a, createdAt: _c, updatedAt: _u, ...data } = current;
  const payload = await getCodec().encode({ ...data, ...patch }, aadFor(TABLE, id));
  await db.projects.update(id, { payload, updatedAt: Date.now() });
}

export async function setProjectArchived(id: ID, archived: boolean): Promise<void> {
  await db.projects.update(id, { archived: archived ? 1 : 0, updatedAt: Date.now() });
}

/** Persists a new manual order. `orderedIds` contains all project ids in the desired order. */
export async function reorderProjects(orderedIds: ID[]): Promise<void> {
  await db.transaction('rw', db.projects, async () => {
    await Promise.all(orderedIds.map((id, index) => db.projects.update(id, { sortOrder: index })));
  });
}

/**
 * Deletes a project with its memberships, templates and cover photo.
 * Persons and experiences are kept (experiences lose their project assignment),
 * because they may belong to other projects as well.
 */
export async function deleteProject(id: ID): Promise<void> {
  await db.transaction(
    'rw',
    [db.projects, db.memberships, db.templates, db.experiences, db.photos, db.photoBlobs],
    async () => {
      await db.memberships.where('projectId').equals(id).delete();
      await db.templates.where('projectId').equals(id).delete();
      await db.experiences.where('projectId').equals(id).modify({ projectId: null });
      await deletePhotosOfOwner('project', id);
      await db.projects.delete(id);
    },
  );
}
