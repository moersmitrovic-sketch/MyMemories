/** Pure aggregation helpers used by the statistic definitions. */
import { getCountry } from '@/lib/countries';
import { parseIsoDate, toIsoDate } from '@/lib/format';
import type { ColumnView } from './types';

const monthShort = new Intl.DateTimeFormat('de-DE', { month: 'short' });
const monthLong = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });

/** Counts per key, sorted by count desc then label. */
export function countBy<T>(items: T[], key: (item: T) => string | null | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

/** Top N entries plus the aggregated remainder. */
export function topWithRest(counts: Map<string, number>, limit: number, label: (key: string) => string) {
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || label(a[0]).localeCompare(label(b[0]), 'de'));
  const top = sorted.slice(0, limit);
  const rest = sorted.slice(limit);
  return {
    top,
    rest: rest.length ? { label: `${rest.length} weitere`, value: rest.reduce((sum, [, v]) => sum + v, 0) } : undefined,
  };
}

/** Last `months` calendar months ending with the month of `now` (oldest first). */
export function monthlySeries(dates: string[], now: Date, months = 12): ColumnView['items'] {
  const counts = countBy(dates, (d) => d.slice(0, 7));
  const items: ColumnView['items'] = [];
  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = toIsoDate(date).slice(0, 7);
    items.push({ key, label: monthShort.format(date).replace('.', ''), longLabel: monthLong.format(date), value: counts.get(key) ?? 0 });
  }
  return items;
}

/** One column per year from the first year with data until the current year (max. 12 years). */
export function yearlySeries(dates: string[], now: Date, maxYears = 12): ColumnView['items'] {
  const counts = countBy(dates, (d) => d.slice(0, 4));
  const years = [...counts.keys()].map(Number);
  const last = now.getFullYear();
  const first = Math.max(years.length ? Math.min(...years) : last, last - maxYears + 1);
  const items: ColumnView['items'] = [];
  for (let y = first; y <= last; y++) items.push({ key: String(y), label: String(y), longLabel: String(y), value: counts.get(String(y)) ?? 0 });
  return items;
}

export function countryLabel(code: string): string {
  return getCountry(code)?.name ?? code;
}

export function isoDateOf(timestamp: number): string {
  return toIsoDate(new Date(timestamp));
}

export function isValidIsoDate(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseIsoDate(value).getTime()));
}

const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
export const fmt = (value: number) => numberFormat.format(value);
