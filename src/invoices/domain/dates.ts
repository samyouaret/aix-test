/**
 * Parse a human-written date into ISO `YYYY-MM-DD`, or null when the written value is not a
 * real calendar date. Never "fixes" an invalid date (e.g. "31/02/2026" → null, not 2026-03-03).
 *
 * Supported shapes (from the samples and common invoice formats):
 *   YYYY-MM-DD · DD/MM/YYYY · DD.MM.YYYY · D Month YYYY · D-Month-YYYY · Month D, YYYY
 * Numeric day/month/year is read day-first (European), matching the dataset.
 */
const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function isValidYmd(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
  );
}

function iso(year: number, month: number, day: number): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

export function parseDate(input: string | null | undefined): string | null {
  if (input == null) return null;
  const s = input.trim().replace(/\s+/g, ' ');
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return isValidYmd(y, mo, d) ? iso(y, mo, d) : null;
  }

  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (m) {
    const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return isValidYmd(y, mo, d) ? iso(y, mo, d) : null;
  }

  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]+)[\s-](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTHS[m[2].toLowerCase()];
    const y = Number(m[3]);
    return mo && isValidYmd(y, mo, d) ? iso(y, mo, d) : null;
  }

  m = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = Number(m[2]);
    const y = Number(m[3]);
    return mo && isValidYmd(y, mo, d) ? iso(y, mo, d) : null;
  }

  return null;
}
