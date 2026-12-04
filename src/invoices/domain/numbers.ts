import Decimal from 'decimal.js';
import { ExtractionError } from './errors';

/**
 * Parse a human-written number ("1,068.00", "14 500,00", "0.08", "-50.00") into a canonical
 * plain decimal string ("1068", "14500", "0.08", "-50"). Deterministic, locale-aware.
 *
 * Rules (documented, and unit-tested in M6):
 * - Space-like characters (incl. NBSP / narrow NBSP) are always thousands separators.
 * - If both "." and "," appear, the right-most one is the decimal separator.
 * - If one separator repeats, it is a thousands separator.
 * - A single separator followed by exactly 3 digits is treated as a thousands separator
 *   ("1,500" -> 1500). Invoice money has at most 2 decimals, so this is safe here.
 * - Non-numeric input (no digits) -> null (the field was not a number).
 * - Digits present but unparseable -> ExtractionError (fail explicitly, don't discard).
 */
/** Unicode whitespace variants used as thousands separators (NBSP, figure/thin/hair/narrow). */
const SPACE_LIKE_CODES = [0x00a0, 0x2007, 0x2009, 0x200a, 0x202f, 0x3000];

function sanitize(raw: string): string {
  let text = raw;
  for (const code of SPACE_LIKE_CODES) {
    text = text.split(String.fromCharCode(code)).join(' ');
  }
  return text.replace(/[^\d.,\-+\s]/g, '').trim();
}

export function parseDecimal(input: string | null | undefined): string | null {
  if (input == null) return null;

  const sanitized = sanitize(input);
  if (sanitized === '' || !/\d/.test(sanitized)) return null;

  let body = sanitized.replace(/\s+/g, '');
  let sign = '';
  if (body.startsWith('-') || body.startsWith('+')) {
    sign = body[0] === '-' ? '-' : '';
    body = body.slice(1);
  }

  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');
  let decimalSep: '.' | ',' | null = null;
  let thousandsSep: '.' | ',' | null = null;

  if (lastDot >= 0 && lastComma >= 0) {
    decimalSep = lastDot > lastComma ? '.' : ',';
    thousandsSep = decimalSep === '.' ? ',' : '.';
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep: '.' | ',' = lastDot >= 0 ? '.' : ',';
    const occurrences = body.split(sep).length - 1;
    if (occurrences > 1) {
      thousandsSep = sep;
    } else if (body.slice(body.lastIndexOf(sep) + 1).length === 3) {
      thousandsSep = sep;
    } else {
      decimalSep = sep;
    }
  }

  let cleaned = body;
  if (thousandsSep) cleaned = cleaned.split(thousandsSep).join('');
  if (decimalSep) {
    const parts = cleaned.split(decimalSep);
    cleaned = `${parts[0]}.${parts.slice(1).join('')}`;
  }

  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new ExtractionError(`Unparseable number: "${input}"`, 'number_unparseable');
  }

  try {
    return new Decimal(`${sign}${cleaned}`).toString();
  } catch {
    throw new ExtractionError(`Unparseable number: "${input}"`, 'number_unparseable');
  }
}
