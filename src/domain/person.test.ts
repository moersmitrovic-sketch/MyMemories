import { currentAge, fullYearsBetween, normalizePersonData, validateAge } from './person';
import { emptyPersonData } from './types';

describe('age', () => {
  it('advances the entered age by full years', () => {
    expect(fullYearsBetween('2024-06-15', new Date(2026, 5, 14))).toBe(1);
    expect(fullYearsBetween('2024-06-15', new Date(2026, 5, 15))).toBe(2);
    expect(currentAge({ age: 30, ageRecordedOn: '2024-06-15' }, new Date(2026, 10, 29))).toBe(32);
    expect(currentAge({ age: 30, ageRecordedOn: null }, new Date(2026, 10, 29))).toBe(30);
    expect(currentAge({ age: null, ageRecordedOn: null })).toBeNull();
  });

  it('validates plausible whole-number ages', () => {
    expect(validateAge(null)).toBeNull();
    expect(validateAge(0)).toBeNull();
    expect(validateAge(130)).toBeNull();
    expect(validateAge(131)).not.toBeNull();
    expect(validateAge(-1)).not.toBeNull();
    expect(validateAge(12.5)).not.toBeNull();
  });
});

describe('normalizePersonData (read-time migration)', () => {
  it('converts a version 1.0 person without losing any value', () => {
    const legacy = {
      firstName: 'Lena',
      lastName: 'Beispiel',
      nickname: 'Lenny',
      birthday: '1990-12-24',
      countryCode: 'DE',
      city: 'Hamburg',
      phone: '+49 151 1234567',
      email: 'lena@example.com',
      metDate: '2020-05-01',
      metPlace: 'Lissabon',
      notes: 'Notiz',
      profilePhotoId: 'photo-1',
      consent: 'given' as const,
    };
    const person = normalizePersonData(legacy);
    expect(person).toEqual({
      name: 'Lena Beispiel',
      nickname: 'Lenny',
      age: 0,
      ageRecordedOn: '1990-12-24',
      countryCode: 'DE',
      phone: '+49 151 1234567',
      metDate: '2020-05-01',
      metPlace: 'Lissabon',
      notes: 'Notiz',
      profilePhotoId: 'photo-1',
      consent: 'given',
      legacy: { firstName: 'Lena', lastName: 'Beispiel', birthday: '1990-12-24', city: 'Hamburg', email: 'lena@example.com' },
    });
    // The age derived from the birthday is exact – also in future years.
    expect(currentAge(person, new Date(2026, 11, 23))).toBe(35);
    expect(currentAge(person, new Date(2026, 11, 24))).toBe(36);
  });

  it('handles 1.0 persons with only a last name or without birthday', () => {
    expect(normalizePersonData({ firstName: '', lastName: 'Muster' })).toMatchObject({ name: 'Muster', age: null, ageRecordedOn: null });
  });

  it('keeps current records unchanged', () => {
    const current = { ...emptyPersonData(), name: 'Ada', age: 41, ageRecordedOn: '2026-01-01', legacy: { city: 'Wien' } };
    expect(normalizePersonData(current)).toEqual(current);
  });
});
