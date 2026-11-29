/**
 * Country challenge: which countries are represented by at least one person.
 * Basis (see ARCHITECTURE.md → Länder):
 * - "sovereign": 193 UN member states + 2 observer states = 195
 * - "all": all 250 codes (ISO 3166-1 + Kosovo) including territories
 */
import { CHALLENGE_COUNTRIES, COUNTRIES, getCountry, type Country } from '@/lib/countries';
import type { ChallengeBasis, Person } from '@/domain/types';

export interface RepresentedCountry {
  country: Country;
  persons: Person[];
  /** False if the country is outside the chosen basis (e.g. a territory with basis "sovereign"). */
  counted: boolean;
}

export interface CountryChallenge {
  basis: ChallengeBasis;
  total: number;
  /** Represented countries that count towards the basis */
  count: number;
  /** 0–1 */
  ratio: number;
  represented: RepresentedCountry[];
  missing: Country[];
  personsByCountry: Map<string, Person[]>;
}

export function basisCountries(basis: ChallengeBasis): readonly Country[] {
  return basis === 'all' ? COUNTRIES : CHALLENGE_COUNTRIES;
}

export function buildCountryChallenge(persons: Person[], basis: ChallengeBasis): CountryChallenge {
  const personsByCountry = new Map<string, Person[]>();
  for (const person of persons) {
    const country = getCountry(person.countryCode);
    if (!country) continue;
    personsByCountry.set(country.code, [...(personsByCountry.get(country.code) ?? []), person]);
  }
  const base = basisCountries(basis);
  const baseCodes = new Set(base.map((c) => c.code));
  const represented = [...personsByCountry]
    .map(([code, list]) => ({ country: getCountry(code)!, persons: list, counted: baseCodes.has(code) }))
    .sort((a, b) => b.persons.length - a.persons.length || a.country.name.localeCompare(b.country.name, 'de'));
  const count = represented.filter((r) => r.counted).length;
  return {
    basis,
    total: base.length,
    count,
    ratio: base.length ? count / base.length : 0,
    represented,
    missing: base.filter((c) => !personsByCountry.has(c.code)),
    personsByCountry,
  };
}

export function formatPercent(ratio: number): string {
  const percent = ratio * 100;
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: percent > 0 && percent < 10 ? 1 : 0 }).format(percent);
}

