/**
 * Custom field logic (templates): type metadata, defaults, validation, formatting and search text.
 * Pure functions only – used by forms, detail views, search and statistics.
 */
import { createId } from '@/lib/id';
import { getCountry } from '@/lib/countries';
import { formatDate, parseIsoDate } from '@/lib/format';
import type { CustomValues, FieldDefinition, FieldType, FieldValue } from './types';

export interface FieldTypeMeta {
  label: string;
  description: string;
  hasOptions: boolean;
}

export const FIELD_TYPE_META: Record<FieldType, FieldTypeMeta> = {
  shortText: { label: 'Kurztext', description: 'Eine Zeile Text', hasOptions: false },
  longText: { label: 'Langtext', description: 'Mehrzeiliger Text', hasOptions: false },
  number: { label: 'Zahl', description: 'Ganz- oder Kommazahl', hasOptions: false },
  date: { label: 'Datum', description: 'Kalenderdatum', hasOptions: false },
  dateTime: { label: 'Datum & Uhrzeit', description: 'Datum mit Uhrzeit', hasOptions: false },
  singleSelect: { label: 'Einfachauswahl', description: 'Eine Option aus einer Liste', hasOptions: true },
  multiSelect: { label: 'Mehrfachauswahl', description: 'Mehrere Optionen aus einer Liste', hasOptions: true },
  boolean: { label: 'Ja/Nein', description: 'Schalter', hasOptions: false },
  phone: { label: 'Telefonnummer', description: 'Telefonnummer', hasOptions: false },
  email: { label: 'E-Mail-Adresse', description: 'E-Mail-Adresse', hasOptions: false },
  url: { label: 'Website', description: 'Internetadresse', hasOptions: false },
  rating: { label: 'Bewertung', description: '1 bis 5 Sterne', hasOptions: false },
  country: { label: 'Land', description: 'Land aus der Länderliste', hasOptions: false },
  place: { label: 'Ort', description: 'Ortsangabe als Text', hasOptions: false },
};

export function createField(type: FieldType, sortOrder: number): FieldDefinition {
  return {
    id: createId(),
    label: '',
    description: '',
    type,
    required: false,
    defaultValue: type === 'multiSelect' ? [] : null,
    options: [],
    sortOrder,
    archived: false,
  };
}

export function activeFields(fields: FieldDefinition[]): FieldDefinition[] {
  return fields.filter((f) => !f.archived).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function isEmptyValue(value: FieldValue | undefined): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
}

/** Initial values for a new record: each field's default value. */
export function initialValues(fields: FieldDefinition[]): CustomValues {
  const values: CustomValues = {};
  for (const field of activeFields(fields)) {
    if (!isEmptyValue(field.defaultValue)) values[field.id] = structuredClone(field.defaultValue);
  }
  return values;
}

/** Parses German or international number input ("1.234,5" or "1234.5"). */
export function parseNumber(input: string): number | null {
  const trimmed = input.trim().replace(/\s/g, '');
  if (!trimmed) return null;
  const normalized = /,\d*$/.test(trimmed) ? trimmed.replace(/\./g, '').replace(',', '.') : trimmed.replace(/,/g, '');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Returns a German error message or null. */
export function validateFieldValue(field: FieldDefinition, value: FieldValue | undefined): string | null {
  if (isEmptyValue(value)) return field.required ? 'Pflichtfeld' : null;
  switch (field.type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? null : 'Bitte eine Zahl eingeben.';
    case 'email':
      return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Ungültige E-Mail-Adresse.';
    case 'url':
      return typeof value === 'string' && /^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i.test(value) ? null : 'Ungültige Internetadresse.';
    case 'rating':
      return typeof value === 'number' && value >= 1 && value <= 5 ? null : 'Bewertung von 1 bis 5.';
    case 'date':
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? null : 'Ungültiges Datum.';
    case 'dateTime':
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? null : 'Ungültiges Datum.';
    case 'country':
      return typeof value === 'string' && getCountry(value) ? null : 'Unbekanntes Land.';
    case 'singleSelect':
      return typeof value === 'string' && field.options.some((o) => o.id === value) ? null : 'Ungültige Auswahl.';
    case 'multiSelect':
      return Array.isArray(value) && value.every((v) => field.options.some((o) => o.id === v)) ? null : 'Ungültige Auswahl.';
    case 'boolean':
      return typeof value === 'boolean' ? null : 'Ungültiger Wert.';
    default:
      return typeof value === 'string' ? null : 'Ungültiger Wert.';
  }
}

/** Validates all active fields. Returns errors keyed by field id. */
export function validateCustomValues(fields: FieldDefinition[], values: CustomValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of activeFields(fields)) {
    const error = validateFieldValue(field, values[field.id]);
    if (error) errors[field.id] = error;
  }
  return errors;
}

const dateTimeFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'short' });
const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 6 });

/** Human readable German representation of a value ('' when empty). */
export function formatFieldValue(field: FieldDefinition, value: FieldValue | undefined): string {
  if (isEmptyValue(value)) return '';
  const optionLabel = (id: string) => field.options.find((o) => o.id === id)?.label ?? '(entfernte Option)';
  switch (field.type) {
    case 'number':
      return typeof value === 'number' ? numberFormat.format(value) : String(value);
    case 'date':
      return typeof value === 'string' ? formatDate(value) : '';
    case 'dateTime': {
      if (typeof value !== 'string') return '';
      const [d, t] = value.split('T');
      const date = parseIsoDate(d ?? '');
      const [h, m] = (t ?? '00:00').split(':').map(Number);
      date.setHours(h ?? 0, m ?? 0);
      return dateTimeFormat.format(date);
    }
    case 'singleSelect':
      return typeof value === 'string' ? optionLabel(value) : '';
    case 'multiSelect':
      return Array.isArray(value) ? value.map(optionLabel).join(', ') : '';
    case 'boolean':
      return value ? 'Ja' : 'Nein';
    case 'rating':
      return typeof value === 'number' ? `${'★'.repeat(value)}${'☆'.repeat(Math.max(0, 5 - value))}` : '';
    case 'country': {
      const country = typeof value === 'string' ? getCountry(value) : undefined;
      return country ? `${country.flag} ${country.name}` : String(value);
    }
    default:
      return String(value);
  }
}

/** Text used by the search (labels instead of option ids, country names instead of codes). */
export function searchTextOf(fields: FieldDefinition[], values: CustomValues): string {
  return fields
    .map((field) => {
      const value = values[field.id];
      if (isEmptyValue(value) || field.type === 'boolean' || field.type === 'rating') return '';
      return formatFieldValue(field, value);
    })
    .filter(Boolean)
    .join(' ');
}

/** Checks whether a value matches a filter value (select/boolean filters). */
export function valueMatches(field: FieldDefinition, value: FieldValue | undefined, filter: string | boolean): boolean {
  if (field.type === 'boolean') return (value === true) === filter;
  if (field.type === 'multiSelect') return Array.isArray(value) && value.includes(filter as string);
  return value === filter;
}

export function isFilterableField(field: FieldDefinition): boolean {
  return field.type === 'singleSelect' || field.type === 'multiSelect' || field.type === 'boolean';
}
