import { buildStatsContext, computeStatistics, fieldStatistic, loadStatisticsData } from './registry';
import { monthlySeries, yearlySeries, topWithRest } from './compute';
import { buildCountryChallenge, formatPercent } from '../countryChallenge';
import { deleteAllData } from '../dataManagement';
import { loadDemoData } from '../demo/demoData';
import { createField } from '@/domain/fields';
import { emptyPersonData, type Person, type Template } from '@/domain/types';
import worldMap from '@/data/world-map.json';
import { CHALLENGE_COUNTRIES, COUNTRIES } from '@/lib/countries';

const person = (id: string, countryCode: string | null): Person => ({ ...emptyPersonData(), id, firstName: id, countryCode, createdAt: 0, updatedAt: 0 });

describe('time series', () => {
  it('builds 12 monthly columns ending with the current month', () => {
    const items = monthlySeries(['2026-11-03', '2026-11-20', '2026-01-05', '2025-11-30', '2024-01-01'], new Date(2026, 10, 29));
    expect(items).toHaveLength(12);
    expect(items[0]).toMatchObject({ key: '2025-12', value: 0 });
    expect(items[10]).toMatchObject({ key: '2026-10', value: 0 });
    expect(items[11]).toMatchObject({ key: '2026-11', value: 2, longLabel: 'November 2026' });
    expect(items.find((i) => i.key === '2026-01')?.value).toBe(1);
  });

  it('builds yearly columns without gaps', () => {
    expect(yearlySeries(['2023-05-01', '2026-01-01', '2026-02-02'], new Date(2026, 0, 1)).map((i) => [i.key, i.value])).toEqual([
      ['2023', 1], ['2024', 0], ['2025', 0], ['2026', 2],
    ]);
  });

  it('aggregates the remainder after the top entries', () => {
    const { top, rest } = topWithRest(new Map([['a', 5], ['b', 3], ['c', 1], ['d', 1]]), 2, (k) => k);
    expect(top).toEqual([['a', 5], ['b', 3]]);
    expect(rest).toEqual({ label: '2 weitere', value: 2 });
  });
});

describe('country challenge', () => {
  it('counts sovereign states and lists territories separately', () => {
    const challenge = buildCountryChallenge([person('a', 'DE'), person('b', 'de'), person('c', 'PR'), person('d', 'JP'), person('e', null), person('f', 'XX')], 'sovereign');
    expect(challenge.total).toBe(195);
    expect(challenge.count).toBe(2);
    expect(challenge.represented.map((r) => [r.country.code, r.persons.length, r.counted])).toEqual([
      ['DE', 2, true], ['JP', 1, true], ['PR', 1, false],
    ]);
    expect(challenge.missing).toHaveLength(193);
    expect(formatPercent(challenge.ratio)).toBe('1');

    const all = buildCountryChallenge([person('c', 'PR')], 'all');
    expect([all.total, all.count]).toEqual([250, 1]);
    expect(formatPercent(0.0526)).toBe('5,3');
  });

  it('has map geometry for (almost) all states', () => {
    const codes = new Set(Object.keys(worldMap.countries));
    const missing = CHALLENGE_COUNTRIES.filter((c) => !codes.has(c.code)).map((c) => c.code);
    // Only a few micro states are too small for the 1:50m map – they still count in the lists.
    expect(missing.length).toBeLessThanOrEqual(10);
    expect([...codes].every((code) => COUNTRIES.some((c) => c.code === code))).toBe(true);
  });
});

describe('statistics registry', () => {
  it('computes field statistics for select, boolean and number fields', () => {
    const select = { ...createField('singleSelect', 0), id: 's', label: 'Niveau', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] };
    const number = { ...createField('number', 1), id: 'n', label: 'Distanz' };
    const flag = { ...createField('boolean', 2), id: 'f', label: 'Vegan' };
    const template: Template = { id: 't', projectId: 'p', kind: 'person', fields: [select, number, flag], createdAt: 0, updatedAt: 0 };
    const persons = [person('1', null), person('2', null), person('3', null)];
    const ctx = {
      ...buildStatsContext({ persons, memberships: [], projects: [], experiences: [], templates: new Map(), personsById: new Map(persons.map((p) => [p.id, p])), projectsById: new Map() }, null, 0),
      memberships: persons.map((p, i) => ({ id: `m${i}`, personId: p.id, projectId: 'p', customValues: { s: i === 2 ? 'b' : 'a', n: i * 10, f: i === 0 }, notes: '', createdAt: 0, updatedAt: 0 })),
    };
    expect(fieldStatistic(ctx, template, select)).toMatchObject({ kind: 'bars', items: [{ label: 'A', value: 2 }, { label: 'B', value: 1 }] });
    expect(fieldStatistic(ctx, template, number)).toMatchObject({ kind: 'summary', items: expect.arrayContaining([{ label: 'Summe', value: '30' }, { label: 'Median', value: '10' }]) });
    expect(fieldStatistic(ctx, template, flag)).toMatchObject({ items: [{ label: 'Ja', value: 1 }, { label: 'Nein', value: 2 }] });
  });

  it('computes all built-in statistics on demo data, globally and per project', async () => {
    await deleteAllData();
    await loadDemoData();
    const data = await loadStatisticsData();
    const global = computeStatistics(buildStatsContext(data, null, data.photoCount));
    expect(global.builtIn.map((s) => s.id)).toEqual([
      'overview', 'experiences-over-time', 'new-persons', 'persons-by-country', 'shared-experiences', 'ratings', 'persons-by-project',
    ]);
    expect(global.builtIn[0]!.result).toMatchObject({ kind: 'kpis', items: expect.arrayContaining([{ label: 'Personen', value: '26' }]) });
    expect(global.fields.length).toBeGreaterThan(3);

    const sport = data.projects.find((p) => p.name === 'Sport')!;
    const project = computeStatistics(buildStatsContext(data, sport.id, null));
    expect(project.builtIn.map((s) => s.id)).not.toContain('persons-by-project');
    expect(project.fields.map((f) => f.title)).toEqual(expect.arrayContaining(['Sportarten', 'Niveau', 'Distanz (km)']));
  });
});
