import { CHALLENGE_COUNTRIES, COUNTRIES, flagEmoji, getCountry } from './countries';

describe('countries', () => {
  it('contains all ISO 3166-1 codes plus Kosovo', () => {
    expect(COUNTRIES).toHaveLength(250);
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(250);
  });

  it('counts 195 sovereign states for the challenge', () => {
    expect(CHALLENGE_COUNTRIES).toHaveLength(195);
    expect(getCountry('VA')?.category).toBe('sovereign');
    expect(getCountry('PS')?.category).toBe('sovereign');
    expect(getCountry('PR')?.category).toBe('territory');
    expect(getCountry('TW')?.category).toBe('partially-recognized');
  });

  it('provides German names and flags', () => {
    expect(getCountry('de')?.name).toBe('Deutschland');
    expect(getCountry('JP')?.name).toBe('Japan');
    expect(flagEmoji('DE')).toBe('🇩🇪');
    expect(getCountry('ZZ')).toBeUndefined();
  });
});
