import { countriesOf, EMPTY_PERSON_FILTERS, filterPersons, loadSearchData, matchesFieldFilters, searchAll } from './search';
import { deleteAllData } from './dataManagement';
import { savePerson } from './persons';
import { saveExperience } from './experiences';
import { createProject } from '@/db/repositories/projects';
import { getTemplate, saveTemplateFields } from '@/db/repositories/templates';
import { createField } from '@/domain/fields';
import { emptyPersonData, type FieldDefinition } from '@/domain/types';

const personData = (overrides: Partial<ReturnType<typeof emptyPersonData>>) => {
  const { profilePhotoId: _p, ...data } = { ...emptyPersonData(), ...overrides };
  return data;
};

async function setup() {
  const project = await createProject({ name: 'Sport', description: 'Laufen und Klettern', icon: 'dumbbell', color: 'coral', coverPhotoId: null });
  const personTemplate = (await getTemplate(project.id, 'person'))!;
  const level: FieldDefinition = { ...createField('singleSelect', 0), label: 'Niveau', options: [{ id: 'pro', label: 'Fortgeschritten' }, { id: 'new', label: 'Anfänger' }] };
  const shoe: FieldDefinition = { ...createField('shortText', 1), label: 'Lieblingsschuh' };
  await saveTemplateFields(personTemplate.id, [level, shoe]);
  const expTemplate = (await getTemplate(project.id, 'experience'))!;
  const distance: FieldDefinition = { ...createField('number', 0), label: 'Distanz' };
  const surface: FieldDefinition = { ...createField('shortText', 1), label: 'Untergrund' };
  await saveTemplateFields(expTemplate.id, [distance, surface]);

  const anna = await savePerson(null, {
    data: personData({ firstName: 'Anna', lastName: 'Läufer', countryCode: 'AT', notes: 'Trinkt gern Matcha', consent: 'given' }),
    projectIds: [project.id],
    profilePhoto: undefined,
    projectValues: { [project.id]: { [level.id]: 'pro', [shoe.id]: 'Trailrunner X' } },
  });
  const bert = await savePerson(null, { data: personData({ firstName: 'Bert', countryCode: 'DE', city: 'Annaberg' }), projectIds: [], profilePhoto: undefined });
  await saveExperience(null, {
    data: { title: 'Stadtlauf', date: '2025-05-01', time: null, location: 'Hamburg', countryCode: 'DE', description: '', rating: null },
    projectId: project.id,
    personIds: [anna],
    newPhotos: [],
    removedPhotoIds: [],
    customValues: { [distance.id]: 10, [surface.id]: 'Asphalt' },
  });
  return { project, level, anna, bert };
}

beforeEach(() => deleteAllData());

describe('global search', () => {
  it('finds persons by notes and custom fields, ranking name matches first', async () => {
    const { anna, bert } = await setup();
    const data = await loadSearchData();

    const byName = searchAll(data, 'anna');
    expect(byName.persons.map((h) => h.item.id)).toEqual([anna, bert]); // Bert matches via city "Annaberg"
    expect(byName.persons[1]?.matchedIn).toEqual(['Wohnort']);
    expect(byName.experiences.map((h) => h.item.title)).toEqual(['Stadtlauf']); // via participant

    const custom = searchAll(data, 'trailrunner');
    expect(custom.persons[0]?.matchedIn).toEqual(['Lieblingsschuh']);
    expect(searchAll(data, 'fortgeschritten').persons).toHaveLength(1);
    expect(searchAll(data, 'matcha').persons[0]?.matchedIn).toEqual(['Notizen']);
    expect(searchAll(data, 'asphalt').experiences[0]?.matchedIn).toEqual(['Untergrund']);
    expect(searchAll(data, 'klettern').projects).toHaveLength(1);
    expect(searchAll(data, 'österreich').persons).toHaveLength(1);
    expect(searchAll(data, '').total).toBe(0);
  });

  it('combines person filters and sort orders', async () => {
    const { project, anna, bert } = await setup();
    const data = await loadSearchData();
    const run = (patch: Partial<typeof EMPTY_PERSON_FILTERS>) => filterPersons(data.persons, { ...EMPTY_PERSON_FILTERS, ...patch }, data).map((p) => p.id);
    expect(run({})).toEqual([anna, bert]);
    expect(run({ projectId: project.id })).toEqual([anna]);
    expect(run({ countryCode: 'DE' })).toEqual([bert]);
    expect(run({ consent: 'given', countryCode: 'DE' })).toEqual([]);
    expect(run({ sort: 'created' })).toEqual([bert, anna]);
    expect(countriesOf(data.persons)).toEqual(['DE', 'AT']); // Deutschland before Österreich
  });

  it('filters by custom select fields', async () => {
    const { level } = await setup();
    const data = await loadSearchData();
    const membership = data.memberships[0]!;
    const fields = [level];
    expect(matchesFieldFilters(fields, membership.customValues, [{ fieldId: level.id, value: 'pro' }])).toBe(true);
    expect(matchesFieldFilters(fields, membership.customValues, [{ fieldId: level.id, value: 'new' }])).toBe(false);
  });
});
