import type { DatePrecision } from '@resqyn/shared';

/** A date as reported by a source, with the precision the source actually gave. */
export interface MappedDate {
  /** The text as reported by the source. */
  raw: string;
  /** Full ISO date (month and year precision use the first day); null when raw is not a real date. */
  value: string | null;
  precision: DatePrecision | null;
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

/**
 * Parses `2024`, `2024-03` or `2024-03-15`. Anything else, or an impossible calendar date such as
 * 2024-02-31, yields value = null so validation can report it instead of the importer guessing.
 */
export function parseSourceDate(raw: string): MappedDate {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(raw.trim());
  if (!match) return { raw, value: null, precision: null };
  const year = Number(match[1]);
  const month = match[2] === undefined ? 1 : Number(match[2]);
  const day = match[3] === undefined ? 1 : Number(match[3]);
  if (year < 1 || !isRealDate(year, month, day)) return { raw, value: null, precision: null };
  const precision: DatePrecision =
    match[3] !== undefined ? 'day' : match[2] !== undefined ? 'month' : 'year';
  const value = `${match[1]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { raw, value, precision };
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
