import { db } from '../database';
import type { ExperiencePersonRecord, ExperienceRecord } from '../schema';
import { aadFor, getCodec } from '@/security/codec';
import { createId } from '@/lib/id';
import type { Experience, ExperienceData, ID } from '@/domain/types';
import { deletePhotosOfOwner } from './photos';

const TABLE = 'experiences';

export async function decodeExperience(record: ExperienceRecord, personIds: ID[]): Promise<Experience> {
  const data = await getCodec().decode(record.payload, aadFor(TABLE, record.id));
  return {
    ...data,
    id: record.id,
    projectId: record.projectId,
    personIds,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function groupPersonIds(links: ExperiencePersonRecord[]): Map<ID, ID[]> {
  const map = new Map<ID, ID[]>();
  for (const link of links) {
    const list = map.get(link.experienceId);
    if (list) list.push(link.personId);
    else map.set(link.experienceId, [link.personId]);
  }
  return map;
}

/** Sorts experiences newest first by date, time and creation. */
export function sortExperiencesChronologically(experiences: Experience[]): Experience[] {
  return [...experiences].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '') || b.createdAt - a.createdAt,
  );
}

export async function decodeExperiences(
  records: ExperienceRecord[],
  links: ExperiencePersonRecord[],
): Promise<Experience[]> {
  const byExperience = groupPersonIds(links);
  return Promise.all(records.map((r) => decodeExperience(r, byExperience.get(r.id) ?? [])));
}

export async function listExperiences(): Promise<Experience[]> {
  const [records, links] = await Promise.all([db.experiences.toArray(), db.experiencePersons.toArray()]);
  return sortExperiencesChronologically(await decodeExperiences(records, links));
}

export async function listExperiencesOfPerson(personId: ID): Promise<Experience[]> {
  const ids = (await db.experiencePersons.where('personId').equals(personId).toArray()).map((l) => l.experienceId);
  const [records, links] = await Promise.all([
    db.experiences.bulkGet(ids),
    db.experiencePersons.where('experienceId').anyOf(ids).toArray(),
  ]);
  const existing = records.filter((r): r is ExperienceRecord => Boolean(r));
  return sortExperiencesChronologically(await decodeExperiences(existing, links));
}

export async function getExperience(id: ID): Promise<Experience | undefined> {
  const [record, links] = await Promise.all([
    db.experiences.get(id),
    db.experiencePersons.where('experienceId').equals(id).toArray(),
  ]);
  return record ? decodeExperience(record, links.map((l) => l.personId)) : undefined;
}

export async function createExperience(
  data: ExperienceData,
  options: { projectId?: ID | null; personIds?: ID[] } = {},
  now: number = Date.now(),
): Promise<Experience> {
  const id = createId();
  const record: ExperienceRecord = {
    id,
    projectId: options.projectId ?? null,
    createdAt: now,
    updatedAt: now,
    payload: await getCodec().encode(data, aadFor(TABLE, id)),
  };
  const personIds = [...new Set(options.personIds ?? [])];
  const links = personIds.map((personId) => ({ id: createId(), experienceId: id, personId }));
  await db.transaction('rw', db.experiences, db.experiencePersons, async () => {
    await db.experiences.add(record);
    await db.experiencePersons.bulkAdd(links);
  });
  return decodeExperience(record, personIds);
}

export async function updateExperience(
  id: ID,
  patch: Partial<ExperienceData>,
  options: { projectId?: ID | null; personIds?: ID[] } = {},
): Promise<void> {
  const current = await getExperience(id);
  if (!current) throw new Error('Erlebnis nicht gefunden');
  const { id: _id, projectId, personIds, createdAt: _c, updatedAt: _u, ...data } = current;
  const payload = await getCodec().encode({ ...data, ...patch }, aadFor(TABLE, id));
  await db.transaction('rw', db.experiences, db.experiencePersons, async () => {
    await db.experiences.update(id, {
      payload,
      projectId: options.projectId === undefined ? projectId : options.projectId,
      updatedAt: Date.now(),
    });
    if (options.personIds) {
      const next = new Set(options.personIds);
      await db.experiencePersons
        .where('experienceId')
        .equals(id)
        .filter((l) => !next.has(l.personId))
        .delete();
      const toAdd = [...next].filter((pid) => !personIds.includes(pid));
      await db.experiencePersons.bulkAdd(toAdd.map((personId) => ({ id: createId(), experienceId: id, personId })));
    }
  });
}

export async function deleteExperience(id: ID): Promise<void> {
  await db.transaction('rw', [db.experiences, db.experiencePersons, db.photos, db.photoBlobs], async () => {
    await db.experiencePersons.where('experienceId').equals(id).delete();
    await deletePhotosOfOwner('experience', id);
    await db.experiences.delete(id);
  });
}
