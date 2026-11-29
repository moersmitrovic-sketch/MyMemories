import { createField, formatFieldValue, initialValues, parseNumber, searchTextOf, validateCustomValues, validateFieldValue, valueMatches } from './fields';
import type { FieldDefinition } from './types';

const field = (type: FieldDefinition['type'], extra: Partial<FieldDefinition> = {}): FieldDefinition => ({
  ...createField(type, 0),
  id: type,
  label: type,
  ...extra,
});

const select = field('singleSelect', { options: [{ id: 'a', label: 'Kaffee' }, { id: 'b', label: 'Tee', archived: true }] });
const multi = field('multiSelect', { options: [{ id: 'x', label: 'Wandern' }, { id: 'y', label: 'Lesen' }] });

describe('custom fields', () => {
  it('parses German and international numbers', () => {
    expect(parseNumber('1.234,5')).toBe(1234.5);
    expect(parseNumber('1234.5')).toBe(1234.5);
    expect(parseNumber('42')).toBe(42);
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });

  it('validates values per type and required flag', () => {
    expect(validateFieldValue(field('shortText', { required: true }), '')).toBe('Pflichtfeld');
    expect(validateFieldValue(field('shortText'), '')).toBeNull();
    expect(validateFieldValue(field('email'), 'kein')).not.toBeNull();
    expect(validateFieldValue(field('url'), 'example.com')).toBeNull();
    expect(validateFieldValue(field('rating'), 6)).not.toBeNull();
    expect(validateFieldValue(field('country'), 'DE')).toBeNull();
    expect(validateFieldValue(select, 'zz')).not.toBeNull();
    expect(validateFieldValue(multi, ['x', 'y'])).toBeNull();
    expect(validateCustomValues([field('number', { required: true }), { ...field('date'), archived: true, required: true }], {})).toEqual({ number: 'Pflichtfeld' });
  });

  it('formats values in German, keeping archived options readable', () => {
    expect(formatFieldValue(select, 'b')).toBe('Tee');
    expect(formatFieldValue(select, 'gone')).toBe('(entfernte Option)');
    expect(formatFieldValue(multi, ['x', 'y'])).toBe('Wandern, Lesen');
    expect(formatFieldValue(field('boolean'), false)).toBe('Nein');
    expect(formatFieldValue(field('number'), 1234.5)).toBe('1.234,5');
    expect(formatFieldValue(field('date'), '2025-03-01')).toBe('1. März 2025');
    expect(formatFieldValue(field('dateTime'), '2025-03-01T18:30')).toContain('18:30');
    expect(formatFieldValue(field('country'), 'FR')).toContain('Frankreich');
    expect(formatFieldValue(field('rating'), 3)).toBe('★★★☆☆');
  });

  it('builds initial values and search text', () => {
    expect(initialValues([field('boolean', { defaultValue: true }), field('shortText')])).toEqual({ boolean: true });
    expect(searchTextOf([select, multi, field('country')], { singleSelect: 'a', multiSelect: ['y'], country: 'JP' })).toBe('Kaffee Lesen 🇯🇵 Japan');
  });

  it('matches filter values', () => {
    expect(valueMatches(multi, ['x'], 'x')).toBe(true);
    expect(valueMatches(select, 'a', 'b')).toBe(false);
    expect(valueMatches(field('boolean'), undefined, false)).toBe(true);
  });
});
