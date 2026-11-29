import { db } from '../database';
import type { MembershipRecord, PersonRecord } from '../schema';
import { aadFor, getCodec } from '@/security/codec';
import { createId } from '@/lib/id';
import type { ID, Membership, MembershipData, Person, PersonData } from '@/domain/types';
import { deletePhotosOfOwner } from './photos';

const TABLE = 'persons';
const MEMBERSHIP_TABLE = 'memberships';

export async function decodePerson(record: PersonRecord): Promise<Person> {
  const data = await getCodec().decode(record.payload, aadFor(TABLE, record.id));
  return { ...data, id: record.id, createdAt: record.createdAt, updatedAt: record.updatedAt };
}

export async function decodeMembership(record: MembershipRecord): Promise<Membership> {
  const data = await getCodec().decode(record.payload, aadFor(MEMBERSHIP_TABLE, record.id));
  return {
    ...data,
    id: record.id,
    personId: record.personId,
    projectId: record.projectId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function listPersons(): Promise<Person[]> {
  return Promise.all((await db.persons.toArray()).map(decodePerson));
}

export async function getPerson(id: ID): Promise<Person | undefined> {
  const record = await db.persons.get(id);
  return record ? decodePerson(record) : undefined;
}

export async function createPerson(
  data: PersonData,
  projectIds: ID[] = [],
  now: number = Date.now(),
): Promise<Person> {
  const id = createId();
  const record: PersonRecord = {
    id,
    createdAt: now,
    updatedAt: now,
    payload: await getCodec().encode(data, aadFor(TABLE, id)),
  };
  const memberships = await Promise.all(projectIds.map((projectId) => buildMembership(id, projectId, now)));
  await db.transaction('rw', db.persons, db.memberships, async () => {
    await db.persons.add(record);
    await db.memberships.bulkAdd(memberships);
  });
  return decodePerson(record);
}

export async function updatePerson(id: ID, patch: Partial<PersonData>): Promise<void> {
  const current = await getPerson(id);
  if (!current) throw new Error('Person nicht gefunden');
  const { id: _id, createdAt: _c, updatedAt: _u, ...data } = current;
  const payload = await getCodec().encode({ ...data, ...patch }, aadFor(TABLE, id));
  await db.persons.update(id, { payload, updatedAt: Date.now() });
}

/** Deletes a person including memberships, experience links and all photos of the person. */
export async function deletePerson(id: ID): Promise<void> {
  await db.transaction('rw', [db.persons, db.memberships, db.experiencePersons, db.photos, db.photoBlobs], async () => {
    await db.memberships.where('personId').equals(id).delete();
    await db.experiencePersons.where('personId').equals(id).delete();
    await deletePhotosOfOwner('person', id);
    await db.persons.delete(id);
  });
}

async function buildMembership(
  personId: ID,
  projectId: ID,
  now: number,
  data: MembershipData = { customValues: {}, notes: '' },
): Promise<MembershipRecord> {
  const id = createId();
  return {
    id,
    personId,
    projectId,
    createdAt: now,
    updatedAt: now,
    payload: await getCodec().encode(data, aadFor(MEMBERSHIP_TABLE, id)),
  };
}

export async function addPersonToProject(personId: ID, projectId: ID, now: number = Date.now()): Promise<void> {
  const existing = await db.memberships.where('[personId+projectId]').equals([personId, projectId]).first();
  if (existing) return;
  await db.memberships.add(await buildMembership(personId, projectId, now));
}

export async function removePersonFromProject(personId: ID, projectId: ID): Promise<void> {
  await db.memberships.where('[personId+projectId]').equals([personId, projectId]).delete();
}

export async function listMemberships(filter: { personId?: ID; projectId?: ID } = {}): Promise<Membership[]> {
  const collection = filter.personId
    ? db.memberships.where('personId').equals(filter.personId)
    : filter.projectId
      ? db.memberships.where('projectId').equals(filter.projectId)
      : db.memberships.toCollection();
  return Promise.all((await collection.toArray()).map(decodeMembership));
}
