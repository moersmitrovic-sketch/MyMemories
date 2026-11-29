import { ageOn, buildPersonExport, buildPersonStats, daysUntilNextBirthday, loadPersonProfile, savePerson, validatePersonData } from './persons';
import { loadProjectDetail, loadProjectsOverview, saveProject } from './projects';
import { fileNamePart } from './fileExport';
import { deleteAllData } from './dataManagement';
import { createProject, setProjectArchived } from '@/db/repositories/projects';
import { createPerson, listMemberships, setPersonProjects, updateMembership } from '@/db/repositories/persons';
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
  const person: Person = { ...emptyPersonData(), id: 'p', firstName: 'A', birthday: '1990-12-24', metDate: '2020-01-01', createdAt: 0, updatedAt: 0 };
  const e = (id: string, date: string, personIds: string[], rating: number | null): Experience => ({
    ...exp(id, date, rating), id, projectId: null, personIds, createdAt: 0, updatedAt: 0,
  });

  it('computes age and birthday distance', () => {
    expect(ageOn('1990-12-24', new Date(2026, 10, 29))).toBe(35);
    expect(ageOn('1990-11-29', new Date(2026, 10, 29))).toBe(36);
    expect(daysUntilNextBirthday('1990-12-24', new Date(2026, 10, 29))).toBe(25);
    expect(daysUntilNextBirthday('1990-11-29', new Date(2026, 10, 29))).toBe(0);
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
  it('requires a name and a valid e-mail address', () => {
    expect(validatePersonData({ firstName: '', lastName: '', nickname: '', email: '', countryCode: null }).name).toBeDefined();
    expect(validatePersonData({ firstName: 'A', lastName: '', nickname: '', email: 'kein-mail', countryCode: null }).email).toBeDefined();
    expect(validatePersonData({ firstName: '', lastName: '', nickname: 'Jo', email: 'jo@example.com', countryCode: 'DE' })).toEqual({});
  });
});

describe('savePerson & memberships', () => {
  it('creates and updates persons with their projects while keeping project data', async () => {
    const a = await createProject(project('A'));
    const b = await createProject(project('B'));
    const id = await savePerson(null, { data: formData({ firstName: 'Testa' }), projectIds: [a.id], profilePhoto: undefined });
    await updateMembership(id, a.id, { notes: 'Notiz in A' });

    await savePerson(id, { data: formData({ firstName: 'Testa', city: 'Teststadt' }), projectIds: [a.id, b.id], profilePhoto: undefined });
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
    await savePerson(person.id, { data: formData({ firstName: 'X' }), projectIds: [], profilePhoto: undefined });
    await savePerson(person.id, { data: formData({ firstName: 'X' }), projectIds: [], profilePhoto: null });
    const profile = await loadPersonProfile(person.id);
    expect(profile?.person.profilePhotoId).toBeNull();
    expect(profile?.photos.map((p) => p.id)).toEqual([photoId]);
  });
});

describe('person profile & export', () => {
  it('loads experiences, companions and exports all data of a person', async () => {
    const p = await createProject(project('Reisen'));
    const anna = await createPerson({ ...emptyPersonData(), firstName: 'Anna', countryCode: 'PT' }, [p.id]);
    const ben = await createPerson({ ...emptyPersonData(), firstName: 'Ben' });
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
    expect(profile.personsById.get(ben.id)?.firstName).toBe('Ben');

    const data = await buildPersonExport(anna.id, new Date('2026-01-01T00:00:00Z'));
    expect(data.format).toBe('mymemories.person-export');
    expect(data.person.firstName).toBe('Anna');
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
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Lea', countryCode: 'DE' }, [id]);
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
