import Dexie from 'dexie';
import { db, MyMemoriesDatabase } from './database';
import { CURRENT_SCHEMA_VERSION, SCHEMA_VERSIONS } from './migrations';
import { createProject, deleteProject, listProjects, reorderProjects, setProjectArchived, updateProject } from './repositories/projects';
import { addPersonToProject, createPerson, deletePerson, listMemberships, listPersons, updatePerson } from './repositories/persons';
import { createExperience, deleteExperience, getExperience, listExperiences, listExperiencesOfPerson, updateExperience } from './repositories/experiences';
import { addPhoto, listPhotosOfOwner, loadPhotoData } from './repositories/photos';
import { getTemplate, saveTemplateFields } from './repositories/templates';
import { getSettings, updateSettings } from './repositories/meta';
import { deleteAllData } from '@/services/dataManagement';
import { emptyPersonData, type ExperienceData, type FieldDefinition } from '@/domain/types';
import { setCodecKey } from '@/security/codec';
import { generateDataKey } from '@/security/crypto';

const project = (name: string) => ({ name, description: '', icon: 'users', color: 'ocean', coverPhotoId: null });
const experience = (title: string, date: string): ExperienceData => ({
  title,
  date,
  time: null,
  location: '',
  countryCode: null,
  description: '',
  rating: null,
  customValues: {},
  photoIds: [],
});

beforeEach(async () => {
  setCodecKey(null);
  await deleteAllData();
});

afterAll(() => setCodecKey(null));

describe('schema & migrations', () => {
  it('has strictly increasing schema versions', () => {
    const versions = SCHEMA_VERSIONS.map((v) => v.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
    expect(CURRENT_SCHEMA_VERSION).toBe(versions.at(-1));
  });

  it('opens a fresh database at the current version', async () => {
    const fresh = new MyMemoriesDatabase('mymemories-test-fresh');
    await fresh.open();
    expect(fresh.verno).toBe(CURRENT_SCHEMA_VERSION);
    fresh.close();
    await Dexie.delete('mymemories-test-fresh');
  });
});

describe('projects', () => {
  it('creates projects with empty templates and keeps sort order', async () => {
    const a = await createProject(project('Reisen'));
    const b = await createProject(project('Sport'));
    expect((await listProjects()).map((p) => p.name)).toEqual(['Reisen', 'Sport']);
    expect((await getTemplate(a.id, 'person'))?.fields).toEqual([]);
    expect(await getTemplate(a.id, 'experience')).toBeDefined();

    await reorderProjects([b.id, a.id]);
    expect((await listProjects()).map((p) => p.name)).toEqual(['Sport', 'Reisen']);

    await updateProject(a.id, { name: 'Weltreisen' });
    await setProjectArchived(b.id, true);
    expect((await listProjects()).map((p) => p.name)).toEqual(['Weltreisen']);
    expect(await listProjects({ includeArchived: true })).toHaveLength(2);
  });

  it('deleting a project keeps persons and detaches experiences', async () => {
    const p = await createProject(project('Familie'));
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Testa' }, [p.id]);
    const exp = await createExperience(experience('Fest', '2025-05-01'), { projectId: p.id, personIds: [person.id] });
    await deleteProject(p.id);
    expect(await listPersons()).toHaveLength(1);
    expect(await listMemberships()).toHaveLength(0);
    expect((await getExperience(exp.id))?.projectId).toBeNull();
    expect(await db.templates.count()).toBe(0);
  });
});

describe('persons', () => {
  it('stores master data once and links multiple projects', async () => {
    const a = await createProject(project('A'));
    const b = await createProject(project('B'));
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Mia', countryCode: 'PT' }, [a.id]);
    await addPersonToProject(person.id, b.id);
    await addPersonToProject(person.id, b.id); // idempotent
    expect(await db.persons.count()).toBe(1);
    expect((await listMemberships({ personId: person.id })).map((m) => m.projectId).sort()).toEqual([a.id, b.id].sort());

    await updatePerson(person.id, { nickname: 'Mimi' });
    expect((await listPersons())[0]).toMatchObject({ firstName: 'Mia', nickname: 'Mimi', countryCode: 'PT' });
  });

  it('deletes a person completely (links and photos)', async () => {
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Weg' });
    const exp = await createExperience(experience('X', '2025-01-01'), { personIds: [person.id] });
    await addPhoto({
      ownerType: 'person',
      ownerId: person.id,
      meta: { mimeType: 'image/jpeg', width: 1, height: 1, byteSize: 3, caption: '' },
      data: new Uint8Array([1, 2, 3]).buffer,
      thumbnail: new Uint8Array([1]).buffer,
    });
    await deletePerson(person.id);
    expect(await db.persons.count()).toBe(0);
    expect(await db.photos.count()).toBe(0);
    expect(await db.photoBlobs.count()).toBe(0);
    expect((await getExperience(exp.id))?.personIds).toEqual([]);
  });
});

describe('experiences', () => {
  it('links multiple persons and sorts chronologically', async () => {
    const p1 = await createPerson({ ...emptyPersonData(), firstName: 'Eins' });
    const p2 = await createPerson({ ...emptyPersonData(), firstName: 'Zwei' });
    await createExperience(experience('Alt', '2023-01-01'), { personIds: [p1.id] });
    const neu = await createExperience(experience('Neu', '2025-06-01'), { personIds: [p1.id, p2.id] });
    expect((await listExperiences()).map((e) => e.title)).toEqual(['Neu', 'Alt']);
    expect((await listExperiencesOfPerson(p2.id)).map((e) => e.title)).toEqual(['Neu']);

    await updateExperience(neu.id, { title: 'Neuer' }, { personIds: [p2.id] });
    expect(await getExperience(neu.id)).toMatchObject({ title: 'Neuer', personIds: [p2.id] });
    expect((await listExperiencesOfPerson(p1.id)).map((e) => e.title)).toEqual(['Alt']);

    await deleteExperience(neu.id);
    expect(await db.experiencePersons.count()).toBe(1);
  });
});

describe('templates', () => {
  it('archives removed fields instead of deleting them', async () => {
    const p = await createProject(project('Vorlagen'));
    const template = (await getTemplate(p.id, 'person'))!;
    const field: FieldDefinition = {
      id: 'f1',
      label: 'Lieblingsessen',
      description: '',
      type: 'shortText',
      required: false,
      defaultValue: null,
      options: [],
      sortOrder: 0,
      archived: false,
    };
    await saveTemplateFields(template.id, [field]);
    await saveTemplateFields(template.id, []);
    const fields = (await getTemplate(p.id, 'person'))!.fields;
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ id: 'f1', archived: true });
  });
});

describe('photos', () => {
  it('stores thumbnails separately from full images', async () => {
    const id = await addPhoto({
      ownerType: 'experience',
      ownerId: 'e1',
      meta: { mimeType: 'image/png', width: 2, height: 2, byteSize: 4, caption: 'Test' },
      data: new Uint8Array([9, 9, 9, 9]).buffer,
      thumbnail: new Uint8Array([7]).buffer,
    });
    expect(await listPhotosOfOwner('experience', 'e1')).toHaveLength(1);
    expect(new Uint8Array((await loadPhotoData(id, 'thumbnail'))!.data)).toEqual(new Uint8Array([7]));
    expect((await loadPhotoData(id, 'full'))!.mimeType).toBe('image/png');
  });
});

describe('encryption readiness', () => {
  it('stores no readable personal content once a data key is active', async () => {
    setCodecKey(await generateDataKey());
    const person = await createPerson({ ...emptyPersonData(), firstName: 'Verschlüsselt', city: 'Geheimstadt' });
    const raw = await db.persons.get(person.id);
    expect(raw?.payload.enc).toBe('aes-gcm');
    expect(JSON.stringify(raw)).not.toContain('Geheimstadt');
    expect((await listPersons())[0]?.city).toBe('Geheimstadt');
  });

  it('reads previously unencrypted records after encryption was enabled', async () => {
    await createPerson({ ...emptyPersonData(), firstName: 'Alt' });
    setCodecKey(await generateDataKey());
    expect((await listPersons())[0]?.firstName).toBe('Alt');
  });
});

describe('settings', () => {
  it('returns defaults and persists updates', async () => {
    expect((await getSettings()).autoLockMinutes).toBe(5);
    await updateSettings({ autoLockMinutes: 1 });
    expect((await getSettings()).autoLockMinutes).toBe(1);
  });
});
