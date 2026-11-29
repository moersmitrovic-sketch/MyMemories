import { buildDashboardSummary, loadDashboardSummary } from './dashboard';
import { hasDemoData, loadDemoData, removeDemoData } from './demo/demoData';
import { deleteAllData } from './dataManagement';
import { createProject } from '@/db/repositories/projects';
import { db } from '@/db/database';
import { emptyPersonData, type Experience, type Person, type Project } from '@/domain/types';

const person = (id: string, countryCode: string | null, updatedAt: number): Person => ({
  ...emptyPersonData(),
  id,
  firstName: id,
  countryCode,
  createdAt: 0,
  updatedAt,
});

const projectOf = (id: string, archived = false): Project => ({
  id,
  name: id,
  description: '',
  icon: 'users',
  color: 'ocean',
  coverPhotoId: null,
  sortOrder: 0,
  archived,
  createdAt: 0,
  updatedAt: 0,
});

const experienceOf = (id: string, projectId: string | null, createdAt: number): Experience => ({
  id,
  projectId,
  personIds: [],
  title: id,
  date: '2025-01-01',
  time: null,
  location: '',
  countryCode: null,
  description: '',
  rating: null,
  customValues: {},
  photoIds: [],
  createdAt,
  updatedAt: createdAt,
});

describe('buildDashboardSummary', () => {
  it('aggregates totals, countries and per-project counts', () => {
    const summary = buildDashboardSummary({
      projects: [projectOf('a'), projectOf('b'), projectOf('old', true)],
      persons: [person('p1', 'DE', 1), person('p2', 'de', 3), person('p3', 'JP', 2), person('p4', 'XX', 0), person('p5', null, 0)],
      memberships: [
        { personId: 'p1', projectId: 'a' },
        { personId: 'p2', projectId: 'a' },
        { personId: 'p2', projectId: 'b' },
      ],
      experiences: [experienceOf('e1', 'a', 1), experienceOf('e2', 'a', 5), experienceOf('e3', null, 3)],
    });
    expect(summary.totals).toEqual({ persons: 5, experiences: 3, projects: 2, countries: 2 });
    expect(summary.challenge).toEqual({ represented: 2, total: 195 });
    expect(summary.projects.map((p) => [p.project.id, p.personCount, p.experienceCount])).toEqual([
      ['a', 2, 2],
      ['b', 1, 0],
    ]);
    expect(summary.recentExperiences.map((e) => e.id)).toEqual(['e2', 'e3', 'e1']);
    expect(summary.recentPersons[0]?.id).toBe('p2');
  });
});

describe('demo data', () => {
  beforeEach(() => deleteAllData());

  it('loads synthetic data and removes only that data again', async () => {
    const own = await createProject({ name: 'Eigenes', description: '', icon: 'users', color: 'ocean', coverPhotoId: null });
    expect(await loadDemoData()).toBeGreaterThan(0);
    expect(await hasDemoData()).toBe(true);
    expect(await loadDemoData()).toBe(0); // not twice

    const summary = await loadDashboardSummary();
    expect(summary.totals.projects).toBe(7);
    expect(summary.totals.persons).toBe(26);
    expect(summary.totals.experiences).toBeGreaterThan(20);
    expect(summary.totals.countries).toBeGreaterThan(5);

    await removeDemoData();
    expect(await hasDemoData()).toBe(false);
    expect((await db.projects.toArray()).map((p) => p.id)).toEqual([own.id]);
    expect(await db.persons.count()).toBe(0);
    expect(await db.photos.count()).toBe(0);
    expect(await db.experiencePersons.count()).toBe(0);
  });
});
