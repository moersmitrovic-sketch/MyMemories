import { db } from '@/db/database';
import { createPerson, decodeMembership, decodePerson, listMemberships, setPersonProjects, updateMembership, updatePerson } from '@/db/repositories/persons';
import { decodeTemplate } from '@/db/repositories/templates';
import { decodeExperiences, sortExperiencesChronologically } from '@/db/repositories/experiences';
import { decodeProjects } from '@/db/repositories/projects';
import { decodePhoto, loadPhotoData } from '@/db/repositories/photos';
import { parseIsoDate, toIsoDate } from '@/lib/format';
import { bytesToBase64 } from '@/security/encoding';
import { getCountry } from '@/lib/countries';
import type { CustomValues, Experience, ID, IsoDate, Membership, Person, PersonData, Photo, Project, Template } from '@/domain/types';
import { importPhotos } from './photos';

const DAY = 86_400_000;

export interface PersonStats {
  experienceCount: number;
  photoCount: number;
  projectCount: number;
  firstExperience: IsoDate | null;
  lastExperience: IsoDate | null;
  averageRating: number | null;
  knownSince: IsoDate | null;
  knownForDays: number | null;
  age: number | null;
  daysUntilBirthday: number | null;
  experiencesPerYear: { year: number; count: number }[];
  topCompanions: { personId: ID; count: number }[];
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function ageOn(birthday: IsoDate, today: Date): number {
  const b = parseIsoDate(birthday);
  let age = today.getFullYear() - b.getFullYear();
  if (today.getMonth() < b.getMonth() || (today.getMonth() === b.getMonth() && today.getDate() < b.getDate())) age--;
  return age;
}

export function daysUntilNextBirthday(birthday: IsoDate, today: Date): number {
  const b = parseIsoDate(birthday);
  const t = startOfDay(today);
  let next = new Date(t.getFullYear(), b.getMonth(), b.getDate());
  if (next < t) next = new Date(t.getFullYear() + 1, b.getMonth(), b.getDate());
  return Math.round((next.getTime() - t.getTime()) / DAY);
}

/** Pure statistics for one person. */
export function buildPersonStats(input: {
  person: Person;
  experiences: Experience[];
  photoCount: number;
  projectCount: number;
  now?: Date;
}): PersonStats {
  const { person, experiences } = input;
  const now = input.now ?? new Date();
  const dates = experiences.map((e) => e.date).sort();
  const ratings = experiences.map((e) => e.rating).filter((r): r is number => typeof r === 'number');

  const perYear = new Map<number, number>();
  for (const e of experiences) {
    const year = Number(e.date.slice(0, 4));
    perYear.set(year, (perYear.get(year) ?? 0) + 1);
  }

  const companions = new Map<ID, number>();
  for (const e of experiences) {
    for (const id of e.personIds) if (id !== person.id) companions.set(id, (companions.get(id) ?? 0) + 1);
  }

  const knownSince = person.metDate ?? dates[0] ?? toIsoDate(new Date(person.createdAt));
  const knownForDays = Math.max(0, Math.floor((startOfDay(now).getTime() - parseIsoDate(knownSince).getTime()) / DAY));

  return {
    experienceCount: experiences.length,
    photoCount: input.photoCount,
    projectCount: input.projectCount,
    firstExperience: dates[0] ?? null,
    lastExperience: dates.at(-1) ?? null,
    averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
    knownSince,
    knownForDays,
    age: person.birthday ? ageOn(person.birthday, now) : null,
    daysUntilBirthday: person.birthday ? daysUntilNextBirthday(person.birthday, now) : null,
    experiencesPerYear: [...perYear].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year),
    topCompanions: [...companions]
      .map(([personId, count]) => ({ personId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}

export interface PersonProfile {
  person: Person;
  memberships: Membership[];
  projects: Project[];
  experiences: Experience[];
  photos: Photo[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
  /** Person templates of the person's projects, keyed by project id. */
  personTemplates: Map<ID, Template>;
  stats: PersonStats;
}

export async function loadPersonProfile(personId: ID): Promise<PersonProfile | null> {
  const record = await db.persons.get(personId);
  if (!record) return null;
  const [membershipRecords, projectRecords, ownLinks, photoRecords] = await Promise.all([
    db.memberships.where('personId').equals(personId).toArray(),
    db.projects.toArray(),
    db.experiencePersons.where('personId').equals(personId).toArray(),
    db.photos.where('[ownerType+ownerId]').equals(['person', personId]).sortBy('createdAt'),
  ]);
  const experienceIds = ownLinks.map((l) => l.experienceId);
  const [experienceRecords, links] = await Promise.all([
    db.experiences.bulkGet(experienceIds),
    db.experiencePersons.where('experienceId').anyOf(experienceIds).toArray(),
  ]);
  const companionIds = [...new Set(links.map((l) => l.personId))].filter((id) => id !== personId);
  const [companionRecords, templateRecords] = await Promise.all([
    db.persons.bulkGet(companionIds),
    db.templates.where('projectId').anyOf(membershipRecords.map((m) => m.projectId)).toArray(),
  ]);

  // Decode only after all reads.
  const person = await decodePerson(record);
  const [memberships, projects, photos, companions, experiences, templates] = await Promise.all([
    Promise.all(membershipRecords.map(decodeMembership)),
    decodeProjects(projectRecords),
    Promise.all(photoRecords.map(decodePhoto)),
    Promise.all(companionRecords.filter((r) => r !== undefined).map(decodePerson)),
    decodeExperiences(experienceRecords.filter((r) => r !== undefined), links),
    Promise.all(templateRecords.filter((t) => t.kind === 'person').map(decodeTemplate)),
  ]);
  const sorted = sortExperiencesChronologically(experiences);
  const projectsById = new Map(projects.map((p) => [p.id, p]));

  return {
    person,
    memberships,
    projects,
    experiences: sorted,
    photos,
    personsById: new Map([person, ...companions].map((p) => [p.id, p])),
    projectsById,
    personTemplates: new Map(templates.map((t) => [t.projectId, t])),
    stats: buildPersonStats({
      person,
      experiences: sorted,
      photoCount: photos.length,
      projectCount: memberships.filter((m) => projectsById.has(m.projectId)).length,
    }),
  };
}

export interface PersonFormInput {
  data: Omit<PersonData, 'profilePhotoId'>;
  projectIds: ID[];
  /** undefined = keep, null = no profile photo, File = import new photo and use it */
  profilePhoto: File | null | undefined;
  /** Project specific custom values (person template), keyed by project id. */
  projectValues?: Record<ID, CustomValues>;
}

/**
 * Creates or updates a person with project assignments and profile photo.
 * A replaced profile photo stays in the person's gallery (nothing is deleted implicitly).
 */
export async function savePerson(personId: ID | null, input: PersonFormInput): Promise<ID> {
  let id = personId;
  if (!id) {
    id = (await createPerson({ ...input.data, profilePhotoId: null }, input.projectIds)).id;
  } else {
    await updatePerson(id, input.data);
    await setPersonProjects(id, input.projectIds);
  }
  if (input.projectValues) {
    const memberships = await listMemberships({ personId: id });
    for (const membership of memberships) {
      const values = input.projectValues[membership.projectId];
      if (!values) continue;
      // Merge: values of archived fields stay untouched.
      await updateMembership(id, membership.projectId, { customValues: { ...membership.customValues, ...values } });
    }
  }
  if (input.profilePhoto !== undefined) {
    const photoId = input.profilePhoto ? ((await importPhotos([input.profilePhoto], 'person', id))[0] ?? null) : null;
    await updatePerson(id, { profilePhotoId: photoId });
  }
  return id;
}

export function validatePersonData(data: Pick<PersonData, 'firstName' | 'lastName' | 'nickname' | 'email' | 'countryCode'>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.firstName.trim() && !data.lastName.trim() && !data.nickname.trim()) {
    errors.name = 'Bitte mindestens Vorname, Nachname oder Spitzname angeben.';
  }
  if (data.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = 'Bitte eine gültige E-Mail-Adresse eingeben.';
  }
  if (data.countryCode && !getCountry(data.countryCode)) errors.countryCode = 'Unbekanntes Land.';
  return errors;
}

// ---------------------------------------------------------------------------
// Export of a single person's data (data subject access / portability)
// ---------------------------------------------------------------------------

export const PERSON_EXPORT_FORMAT = 'mymemories.person-export';
export const PERSON_EXPORT_VERSION = 1;

export async function buildPersonExport(personId: ID, now: Date = new Date()) {
  const profile = await loadPersonProfile(personId);
  if (!profile) throw new Error('Person nicht gefunden');
  const photos = await Promise.all(
    profile.photos.map(async (photo) => {
      const file = await loadPhotoData(photo.id, 'full');
      return {
        id: photo.id,
        mimeType: photo.mimeType,
        width: photo.width,
        height: photo.height,
        caption: photo.caption,
        isProfilePhoto: photo.id === profile.person.profilePhotoId,
        dataBase64: file ? bytesToBase64(new Uint8Array(file.data)) : null,
      };
    }),
  );
  const { profilePhotoId: _photo, ...person } = profile.person;
  return {
    format: PERSON_EXPORT_FORMAT,
    version: PERSON_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    person: { ...person, country: getCountry(person.countryCode)?.name ?? null },
    projects: profile.memberships.map((m) => ({
      projectId: m.projectId,
      projectName: profile.projectsById.get(m.projectId)?.name ?? null,
      notes: m.notes,
      customValues: m.customValues,
    })),
    experiences: profile.experiences.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      time: e.time,
      location: e.location,
      description: e.description,
      rating: e.rating,
      projectName: e.projectId ? (profile.projectsById.get(e.projectId)?.name ?? null) : null,
      otherPersons: e.personIds.filter((id) => id !== personId).length,
    })),
    photos,
  };
}

export type PersonExport = Awaited<ReturnType<typeof buildPersonExport>>;
