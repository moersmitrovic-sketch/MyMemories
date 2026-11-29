import { db } from '@/db/database';
import { decodeProjects } from '@/db/repositories/projects';
import { decodeMembership, decodePerson } from '@/db/repositories/persons';
import { decodeExperiences } from '@/db/repositories/experiences';
import { getCountry } from '@/lib/countries';
import { basisCountries } from './countryChallenge';
import { getSettings } from '@/db/repositories/meta';
import type { ChallengeBasis, Experience, ID, Membership, Person, Project } from '@/domain/types';

export interface ProjectSummary {
  project: Project;
  personCount: number;
  experienceCount: number;
}

export interface DashboardSummary {
  totals: {
    persons: number;
    experiences: number;
    projects: number;
    countries: number;
  };
  /** Progress of the country challenge (sovereign states only, see lib/countries.ts). */
  challenge: { represented: number; total: number };
  recentExperiences: Experience[];
  recentPersons: Person[];
  projects: ProjectSummary[];
  personsById: Map<ID, Person>;
  projectsById: Map<ID, Project>;
}

export interface DashboardInput {
  projects: Project[];
  persons: Person[];
  memberships: Pick<Membership, 'personId' | 'projectId'>[];
  experiences: Experience[];
}

export const RECENT_EXPERIENCES_LIMIT = 5;
export const RECENT_PERSONS_LIMIT = 8;

/** Distinct, valid country codes among all persons. */
export function representedCountries(persons: Pick<Person, 'countryCode'>[]): Set<string> {
  const codes = new Set<string>();
  for (const p of persons) {
    const country = getCountry(p.countryCode);
    if (country) codes.add(country.code);
  }
  return codes;
}

/** Pure aggregation – kept free of database access so it is easy to test and reuse. */
export function buildDashboardSummary(input: DashboardInput, basis: ChallengeBasis = 'sovereign'): DashboardSummary {
  const activeProjects = input.projects.filter((p) => !p.archived);

  const personsPerProject = new Map<ID, Set<ID>>();
  for (const m of input.memberships) {
    const set = personsPerProject.get(m.projectId) ?? new Set<ID>();
    set.add(m.personId);
    personsPerProject.set(m.projectId, set);
  }
  const experiencesPerProject = new Map<ID, number>();
  for (const e of input.experiences) {
    if (e.projectId) experiencesPerProject.set(e.projectId, (experiencesPerProject.get(e.projectId) ?? 0) + 1);
  }

  const countries = representedCountries(input.persons);
  const base = basisCountries(basis);
  const challengeCodes = new Set(base.map((c) => c.code));

  return {
    challenge: {
      represented: [...countries].filter((code) => challengeCodes.has(code)).length,
      total: base.length,
    },
    totals: {
      persons: input.persons.length,
      experiences: input.experiences.length,
      projects: activeProjects.length,
      countries: countries.size,
    },
    recentExperiences: [...input.experiences]
      .sort((a, b) => b.createdAt - a.createdAt || b.date.localeCompare(a.date))
      .slice(0, RECENT_EXPERIENCES_LIMIT),
    recentPersons: [...input.persons].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT_PERSONS_LIMIT),
    projects: activeProjects.map((project) => ({
      project,
      personCount: personsPerProject.get(project.id)?.size ?? 0,
      experienceCount: experiencesPerProject.get(project.id) ?? 0,
    })),
    personsById: new Map(input.persons.map((p) => [p.id, p])),
    projectsById: new Map(input.projects.map((p) => [p.id, p])),
  };
}

/**
 * Loads everything needed by the dashboard. All Dexie reads happen first (so that
 * liveQuery can track them), decryption happens afterwards.
 */
export async function loadDashboardSummary(): Promise<DashboardSummary> {
  const settings = await getSettings();
  const [projectRecords, personRecords, membershipRecords, experienceRecords, links] = await Promise.all([
    db.projects.toArray(),
    db.persons.toArray(),
    db.memberships.toArray(),
    db.experiences.toArray(),
    db.experiencePersons.toArray(),
  ]);
  const [projects, persons, memberships, experiences] = await Promise.all([
    decodeProjects(projectRecords),
    Promise.all(personRecords.map(decodePerson)),
    Promise.all(membershipRecords.map(decodeMembership)),
    decodeExperiences(experienceRecords, links),
  ]);
  return buildDashboardSummary({ projects, persons, memberships, experiences }, settings.challengeBasis);
}
