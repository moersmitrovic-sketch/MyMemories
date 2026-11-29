import { buildPersonExport, buildPersonStats, loadPersonProfile, savePerson, validatePersonData } from './persons';
import { loadProjectDetail, loadProjectsOverview, saveProject } from './projects';
import { fileNamePart } from './fileExport';
import { deleteAllData } from './dataManagement';
import { createProject, setProjectArchived } from '@/db/repositories/projects';
import { createPerson, listMemberships, listPersons, setPersonProjects, updateMembership } from '@/db/repositories/persons';
import { db } from '@/db/database';
import { createExperience } from '@/db/repositories/experiences';
import { addPhoto } from '@/db/repositories/photos';
import { emptyPersonData, type Experience, type ExperienceData, type Person } from '@/domain/types';

const project = (name: string) => ({ name, description: '', icon: 'users', color: 'ocean', coverPhotoId: null });
const exp = (title: string, date: string, rating: number | null = null): ExperienceData => ({
  title, date, time: null, location: '', countryCode: null, description: '', rating, customValues: {}, photoIds: [],
});
const formData = (overrides: Partial<Person> = {}) => {
  const { profilePhotoId: _p, ...data } = { ...emptyPersonData(), ...overrides };
  return data;
};

beforeEach(() => deleteAllData());

describe('person statistics', () => {
  const person: Person = { ...emptyPersonData(), id: 'p', name: 'A', age: 30, ageRecordedOn: '2021-06-01', metDate: '2020-01-01', createdAt: 0, updatedAt: 0 };
  const e = (id: string, date: string, personIds: string[], rating: number | null): Experience => ({
    ...exp(id, date, rating), id, projectId: null, personIds, createdAt: 0, updatedAt: 0,
  });

  it('aggregates experiences, ratings and companions', () => {
    const stats = buildPersonStats({
      person,
      experiences: [e('1', '2024-03-01', ['p', 'x'], 4), e('2', '2025-05-01', ['p', 'x', 'y'], 5), e('3', '2025-06-01', ['p'], null)],
      photoCount: 2,
      projectCount: 1,
      now: new Date(2026, 10, 29),
    });
    expect(stats).toMatchObject({
      experienceCount: 3,
      firstExperience: '2024-03-01',
      lastExperience: '2025-06-01',
      averageRating: 4.5,
      knownSince: '2020-01-01',
      age: 35,
      experiencesPerYear: [{ year: 2024, count: 1 }, { year: 2025, count: 2 }],
      topCompanions: [{ personId: 'x', count: 2 }, { personId: 'y', count: 1 }],
    });
    expect(stats.knownForDays).toBeGreaterThan(2500);
  });
});

describe('person validation', () => {
  it('requires a name or nickname and a plausible age', () => {
    expect(validatePersonData({ name: ' ', nickname: '', age: null, countryCode: null }).name).toBeDefined();
    expect(validatePersonData({ name: 'A', nickname: '', age: 131, countryCode: null }).age).toBeDefined();
    expect(validatePersonData({ name: 'A', nickname: '', age: 2.5, countryCode: null }).age).toBeDefined();
    expect(validatePersonData({ name: ' ', nickname: 'Jo', age: 34, countryCode: 'DE' })).toEqual({});
  });
});

describe('savePerson & memberships', () => {
  it('creates and updates persons with their projects while keeping project data', async () => {
    const a = await createProject(project('A'));
    const b = await createProject(project('B'));
    const id = await savePerson(null, { data: formData({ name: 'Testa' }), projectIds: [a.id] });
    await updateMembership(id, a.id, { notes: 'Notiz in A' });

    await savePerson(id, { data: formData({ name: 'Testa', phone: '+43 1 234' }), projectIds: [a.id, b.id] });
    const memberships = await listMemberships({ personId: id });
    expect(memberships.map((m) => m.projectId).sort()).toEqual([a.id, b.id].sort());
    expect(memberships.find((m) => m.projectId === a.id)?.notes).toBe('Notiz in A');

    await setPersonProjects(id, [b.id]);
    expect((await listMemberships({ personId: id })).map((m) => m.projectId)).toEqual([b.id]);
  });

  it('unsets the profile photo without deleting it from the gallery', async () => {
    const person = await createPerson(emptyPersonData());
    const photoId = await addPhoto({
      ownerType: 'person', ownerId: person.id,
      meta: { mimeType: 'image/jpeg', width: 1, height: 1, byteSize: 1, caption: '' },
      data: new Uint8Array([1]).buffer, thumbnail: new Uint8Array([1]).buffer,
    });
    await savePerson(person.id, { data: formData({ name: 'X' }), projectIds: [] });
    await savePerson(person.id, { data: formData({ name: 'X' }), projectIds: [], photos: [] });
    const profile = await loadPersonProfile(person.id);
    expect(profile?.person.profilePhotoId).toBeNull();
    expect(profile?.photos.map((p) => p.id)).toEqual([photoId]);
  });
});

describe('person profile & export', () => {
  it('loads experiences, companions and exports all data of a person', async () => {
    const p = await createProject(project('Reisen'));
    const anna = await createPerson({ ...emptyPersonData(), name: 'Anna', countryCode: 'PT' }, [p.id]);
    const ben = await createPerson({ ...emptyPersonData(), name: 'Ben' });
    await createExperience(exp('Lissabon', '2025-04-02', 5), { projectId: p.id, personIds: [anna.id, ben.id] });
    await createExperience(exp('Porto', '2025-05-02'), { personIds: [anna.id] });
    await addPhoto({
      ownerType: 'person', ownerId: anna.id,
      meta: { mimeType: 'image/jpeg', width: 1, height: 1, byteSize: 3, caption: '' },
      data: new Uint8Array([1, 2, 3]).buffer, thumbnail: new Uint8Array([1]).buffer,
    });

    const profile = (await loadPersonProfile(anna.id))!;
    expect(profile.experiences.map((e) => e.title)).toEqual(['Porto', 'Lissabon']);
    expect(profile.stats.topCompanions).toEqual([{ personId: ben.id, count: 1 }]);
    expect(profile.personsById.get(ben.id)?.name).toBe('Ben');

    const data = await buildPersonExport(anna.id, new Date('2026-01-01T00:00:00Z'));
    expect(data.format).toBe('mymemories.person-export');
    expect(data.person.name).toBe('Anna');
    expect(data.person.country).toBe('Portugal');
    expect(data.projects[0]?.projectName).toBe('Reisen');
    expect(data.experiences).toHaveLength(2);
    expect(data.photos[0]?.dataBase64).toBe('AQID');
    expect(JSON.stringify(data)).not.toContain('Ben'); // other persons are not exported
  });

  it('returns null for unknown persons', async () => {
    expect(await loadPersonProfile('missing')).toBeNull();
  });
});

describe('projects service', () => {
  it('separates archived projects and counts members', async () => {
    const a = await createProject(project('Aktiv'));
    const b = await createProject(project('Alt'));
    await createPerson(emptyPersonData(), [a.id, b.id]);
    await setProjectArchived(b.id, true);
    const overview = await loadProjectsOverview();
    expect(overview.active.map((c) => [c.project.name, c.personCount])).toEqual([['Aktiv', 1]]);
    expect(overview.archived.map((c) => c.project.name)).toEqual(['Alt']);
  });

  it('loads project details and saves projects', async () => {
    const id = await saveProject(null, { data: { name: 'Sport', description: 'Laufen', icon: 'dumbbell', color: 'coral' }, cover: undefined });
    const person = await createPerson({ ...emptyPersonData(), name: 'Lea', countryCode: 'DE' }, [id]);
    await createExperience(exp('Lauf', '2025-01-01'), { projectId: id, personIds: [person.id] });
    await saveProject(id, { data: { name: 'Sport & Lauf', description: '', icon: 'dumbbell', color: 'coral' }, cover: undefined });

    const detail = (await loadProjectDetail(id))!;
    expect(detail.project.name).toBe('Sport & Lauf');
    expect(detail.stats).toEqual({ persons: 1, experiences: 1, countries: 1, photos: 0 });
    expect(await loadProjectDetail('missing')).toBeNull();
  });
});

describe('fileNamePart', () => {
  it('creates safe file names', () => {
    expect(fileNamePart('Jürgen Groß-Müller')).toBe('jurgen-gross-muller');
    expect(fileNamePart('***')).toBe('export');
  });
});

describe('data model 1.1 migration', () => {
  it('reads, updates and exports persons stored in the 1.0 format without losing values', async () => {
    // A record as written by version 1.0 (payload shape with first/last name, birthday, city, e-mail).
    await db.persons.add({
      id: 'old',
      createdAt: 1,
      updatedAt: 1,
      payload: {
        enc: 'none',
        data: {
          firstName: 'Ole',
          lastName: 'Alt',
          nickname: '',
          birthday: '1980-01-15',
          countryCode: 'NO',
          city: 'Bergen',
          phone: '',
          email: 'ole@example.com',
          metDate: null,
          metPlace: '',
          notes: '',
          profilePhotoId: null,
          consent: 'unknown',
        } as never,
      },
    });
    const [person] = await listPersons();
    expect(person).toMatchObject({ name: 'Ole Alt', countryCode: 'NO', legacy: { city: 'Bergen', email: 'ole@example.com', birthday: '1980-01-15' } });

    // Saving with the new form keeps the legacy values.
    await savePerson('old', { data: formData({ name: 'Ole Alt', phone: '+47 123' }), projectIds: [] });
    const [saved] = await listPersons();
    expect(saved).toMatchObject({ name: 'Ole Alt', phone: '+47 123', legacy: { city: 'Bergen', email: 'ole@example.com' } });

    const exported = await buildPersonExport('old');
    expect(exported.version).toBe(2);
    expect(exported.person.legacy?.city).toBe('Bergen');
  });
});

describe('person photos in the form', () => {
  const photo = (ownerId: string) =>
    addPhoto({
      ownerType: 'person',
      ownerId,
      meta: { mimeType: 'image/jpeg', width: 1, height: 1, byteSize: 1, caption: '' },
      data: new Uint8Array([1]).buffer,
      thumbnail: new Uint8Array([1]).buffer,
    });

  it('uses the first photo as profile photo and deletes removed photos', async () => {
    const person = await createPerson({ ...emptyPersonData(), name: 'Foto' });
    const [a, b, c] = [await photo(person.id), await photo(person.id), await photo(person.id)];
    await savePerson(person.id, {
      data: formData({ name: 'Foto' }),
      projectIds: [],
      photos: [{ kind: 'existing', id: c }, { kind: 'existing', id: a }],
      removedPhotoIds: [b],
    });
    const profile = (await loadPersonProfile(person.id))!;
    expect(profile.person.profilePhotoId).toBe(c);
    expect(profile.photos.map((p) => p.id).sort()).toEqual([a, c].sort());

    await savePerson(person.id, { data: formData({ name: 'Foto' }), projectIds: [], photos: [], removedPhotoIds: [a, c] });
    const empty = (await loadPersonProfile(person.id))!;
    expect(empty.person.profilePhotoId).toBeNull();
    expect(empty.photos).toHaveLength(0);
  });
});
