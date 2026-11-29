/**
 * Person helpers: read-time migration of older records and age calculation.
 *
 * Person payloads may be encrypted, so a Dexie schema upgrade cannot rewrite them.
 * Instead every decoded record passes through `normalizePersonData`; the new shape is
 * written back the next time the person is saved. No value is ever dropped.
 */
import { parseIsoDate } from '@/lib/format';
import type { IsoDate, LegacyPersonFields, PersonData } from './types';

export const MIN_AGE = 0;
export const MAX_AGE = 130;

/** Full years between two calendar dates. */
export function fullYearsBetween(from: IsoDate, to: Date): number {
  const start = parseIsoDate(from);
  let years = to.getFullYear() - start.getFullYear();
  if (to.getMonth() < start.getMonth() || (to.getMonth() === start.getMonth() && to.getDate() < start.getDate())) years--;
  return Math.max(0, years);
}

/** Current age: the entered age, advanced by the full years since it was entered. */
export function currentAge(person: Pick<PersonData, 'age' | 'ageRecordedOn'>, now: Date = new Date()): number | null {
  if (person.age === null || person.age === undefined) return null;
  return person.age + (person.ageRecordedOn ? fullYearsBetween(person.ageRecordedOn, now) : 0);
}

export function validateAge(age: number | null): string | null {
  if (age === null) return null;
  if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) return `Bitte ein Alter zwischen ${MIN_AGE} und ${MAX_AGE} eingeben.`;
  return null;
}

export type StoredPersonData = Partial<PersonData> & LegacyPersonFields;

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Converts any stored person payload (1.0 or newer) into the current shape. */
export function normalizePersonData(raw: StoredPersonData): PersonData {
  if (typeof raw.name === 'string') {
    return {
      name: raw.name,
      nickname: str(raw.nickname),
      age: typeof raw.age === 'number' ? raw.age : null,
      ageRecordedOn: typeof raw.ageRecordedOn === 'string' ? raw.ageRecordedOn : null,
      countryCode: raw.countryCode ?? null,
      phone: str(raw.phone),
      metDate: raw.metDate ?? null,
      metPlace: str(raw.metPlace),
      notes: str(raw.notes),
      profilePhotoId: raw.profilePhotoId ?? null,
      consent: raw.consent ?? 'unknown',
      ...(raw.legacy ? { legacy: raw.legacy } : {}),
    };
  }

  // Data model 1.0
  const legacy: LegacyPersonFields = {};
  for (const key of ['firstName', 'lastName', 'birthday', 'city', 'email'] as const) {
    const value = str(raw[key]).trim();
    if (value) legacy[key] = value;
  }
  const birthday = legacy.birthday;
  return {
    name: [legacy.firstName, legacy.lastName].filter(Boolean).join(' '),
    nickname: str(raw.nickname),
    // "0 years on the birthday" – currentAge() then yields the exact age, every year.
    age: birthday ? 0 : null,
    ageRecordedOn: birthday ?? null,
    countryCode: raw.countryCode ?? null,
    phone: str(raw.phone),
    metDate: raw.metDate ?? null,
    metPlace: str(raw.metPlace),
    notes: str(raw.notes),
    profilePhotoId: raw.profilePhotoId ?? null,
    consent: raw.consent ?? 'unknown',
    ...(Object.keys(legacy).length ? { legacy } : {}),
  };
}
