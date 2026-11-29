import {
  activeFilterCount,
  availableYears,
  EMPTY_FILTERS,
  filterExperiences,
  groupByMonth,
  loadExperienceDetail,
  loadExperienceIndex,
  moveExperiencePhoto,
  orderPhotos,
  removeExperiencePhoto,
  saveExperience,
  validateExperience,
} from './experiences';
import { deleteAllData } from './dataManagement';
import { createPerson } from '@/db/repositories/persons';
import { createProject } from '@/db/repositories/projects';
import { addPhoto, updatePhotoMeta } from '@/db/repositories/photos';
import { getExperience } from '@/db/repositories/experiences';
import { db } from '@/db/database';
import { emptyPersonData, type Experience, type Person, type Photo, type Project } from '@/domain/types';

const base = { time: null, location: '', countryCode: null, description: '', rating: null };

function exp(id: string, date: string, extra: Partial<Experience> = {}): Experience {
  return { ...base, id, title: id, date, projectId: null, personIds: [], customValues: {}, photoIds: [], createdAt: 0, updatedAt: 0, ...extra };
}

async function photoFor(ownerId: string) {
  return addPhoto({
    ownerType: 'experience', ownerId,
    meta: { mimeType: 'image/jpeg', width: 1, height: 1, byteSize: 1, caption: '' },
    data: new Uint8Array([1]).buffer, thumbnail: new Uint8Array([1]).buffer,
  });
}

beforeEach(() => deleteAllData());

describe('validation', () => {
  it('requires title and valid date/time', () => {
    expect(validateExperience({ title: '', date: '2025-01-01', time: null, rating: null }).title).toBeDefined();
    expect(validateExperience({ title: 'X', date: '', time: null, rating: null }).date).toBeDefined();
    expect(validateExperience({ title: 'X', date: '2025-01-01', time: '25:00', rating: null }).time).toBeDefined();
    expect(validateExperience({ title: 'X', date: '2025-01-01', time: '18:30', rating: 5 })).toEqual({});
  });
});

describe('filtering & grouping', () => {
  const lena: Person = { ...emptyPersonData(), id: 'p1', firstName: 'Lena', lastName: 'Muster', createdAt: 0, updatedAt: 0 };
  const travel: Project = { id: 'r', name: 'Reisen', description: '', icon: 'plane', color: 'sand', coverPhotoId: null, sortOrder: 0, archived: false, createdAt: 0, updatedAt: 0 };
  const lookup = { personsById: new Map([[lena.id, lena]]), projectsById: new Map([[travel.id, travel]]) };
  const list = [
    exp('Kyoto Tempel', '2025-11-03', { projectId: 'r', personIds: ['p1'], rating: 5, photoIds: ['x'], countryCode: 'JP' }),
    exp('Grillabend', '2025-11-20', { rating: 3, location: 'Badesee' }),
    exp('Hüttenabend', '2024-02-10', { personIds: ['p1'] }),
  ];

  it('searches across title, place, country, persons and project', () => {
    const q = (query: string) => filterExperiences(list, { ...EMPTY_FILTERS, query }, lookup).map((e) => e.id);
    expect(q('japan')).toEqual(['Kyoto Tempel']);
    expect(q('lena')).toEqual(['Kyoto Tempel', 'Hüttenabend']);
    expect(q('reisen')).toEqual(['Kyoto Tempel']);
    expect(q('huttenabend')).toEqual(['Hüttenabend']);
    expect(q('badesee grill')).toEqual(['Grillabend']);
  });

  it('combines filters and sorting', () => {
    const f = { ...EMPTY_FILTERS, personId: 'p1', year: 2025 };
    expect(filterExperiences(list, f, lookup).map((e) => e.id)).toEqual(['Kyoto Tempel']);
    expect(filterExperiences(list, { ...EMPTY_FILTERS, minRating: 4 }, lookup)).toHaveLength(1);
    expect(filterExperiences(list, { ...EMPTY_FILTERS, withPhotosOnly: true }, lookup)).toHaveLength(1);
    expect(filterExperiences(list, { ...EMPTY_FILTERS, sort: 'oldest' }, lookup).map((e) => e.id)).toEqual(['Hüttenabend', 'Kyoto Tempel', 'Grillabend']);
    expect(activeFilterCount(f)).toBe(2);
  });

  it('groups by month and lists years', () => {
    const sorted = filterExperiences(list, EMPTY_FILTERS, lookup);
    expect(groupByMonth(sorted).map((g) => [g.label, g.experiences.length])).toEqual([
      ['November 2025', 2],
      ['Februar 2024', 1],
    ]);
    expect(availableYears(list)).toEqual([2025, 2024]);
  });

  it('orders photos by the stored order', () => {
    const photo = (id: string, createdAt: number) => ({ id, createdAt }) as Photo;
    expect(orderPhotos([photo('a', 1), photo('b', 2), photo('c', 3)], ['c', 'a']).map((p) => p.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('saveExperience', () => {
  it('creates and updates experiences with persons, project and photo changes', async () => {
    const project = await createProject({ name: 'Reisen', description: '', icon: 'plane', color: 'sand', coverPhotoId: null });
    const a = await createPerson({ ...emptyPersonData(), firstName: 'A' });
    const b = await createPerson({ ...emptyPersonData(), firstName: 'B' });
    const id = await saveExperience(null, {
      data: { ...base, title: 'Lissabon', date: '2025-04-02', rating: 4 },
      projectId: project.id,
      personIds: [a.id],
      newPhotos: [],
      removedPhotoIds: [],
    });
    const p1 = await photoFor(id);
    const p2 = await photoFor(id);
    const current = (await getExperience(id))!;
    await saveExperience(id, {
      data: { ...base, title: 'Lissabon & Porto', date: current.date, rating: 5 },
      projectId: null,
      personIds: [a.id, b.id],
      newPhotos: [],
      removedPhotoIds: [p1],
    });
    const detail = (await loadExperienceDetail(id))!;
    expect(detail.experience).toMatchObject({ title: 'Lissabon & Porto', rating: 5, projectId: null });
    expect(detail.persons.map((p) => p.firstName)).toEqual(['A', 'B']);
    expect(detail.photos.map((p) => p.id)).toEqual([p2]);
  });

  it('removes, reorders and captions photos', async () => {
    const id = await saveExperience(null, { data: { ...base, title: 'X', date: '2025-01-01' }, projectId: null, personIds: [], newPhotos: [], removedPhotoIds: [] });
    const p1 = await photoFor(id);
    const p2 = await photoFor(id);
    const p3 = await photoFor(id);
    // photos added directly are not yet part of photoIds – moving registers them
    await moveExperiencePhoto(id, p1, 0);
    await moveExperiencePhoto(id, p2, 1);
    await moveExperiencePhoto(id, p3, 0);
    expect((await getExperience(id))!.photoIds).toEqual([p3, p1, p2]);
    await removeExperiencePhoto(id, p1);
    await updatePhotoMeta(p2, { caption: 'Am Strand' });
    const detail = (await loadExperienceDetail(id))!;
    expect(detail.photos.map((p) => [p.id, p.caption])).toEqual([[p3, ''], [p2, 'Am Strand']]);
    expect(await db.photoBlobs.count()).toBe(2);
  });

  it('loads the timeline index', async () => {
    await createPerson({ ...emptyPersonData(), firstName: 'Zed' });
    await saveExperience(null, { data: { ...base, title: 'Alt', date: '2020-01-01' }, projectId: null, personIds: [], newPhotos: [], removedPhotoIds: [] });
    await saveExperience(null, { data: { ...base, title: 'Neu', date: '2025-01-01' }, projectId: null, personIds: [], newPhotos: [], removedPhotoIds: [] });
    const index = await loadExperienceIndex();
    expect(index.experiences.map((e) => e.title)).toEqual(['Neu', 'Alt']);
    expect(index.persons).toHaveLength(1);
    expect(await loadExperienceDetail('missing')).toBeNull();
  });
});
