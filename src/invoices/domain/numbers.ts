import Decimal from 'decimal.js';
import { toIsoCurrency } from './currency';
import { ExtractionError } from './errors';

const LEADING_GROUP = /^[1-9]\d{0,2}$/;
const GROUP = /^\d{3}$/;

function ungroup(integer: string): string | null {
  const separator = integer.match(/[., ]/)?.[0];
  if (!separator) return integer;
  const [first, ...groups] = integer.split(separator);
  if (!LEADING_GROUP.test(first) || !groups.every((group) => GROUP.test(group))) return null;
  return first + groups.join('');
}

function parseMagnitude(body: string): string | null {
  const separators = body.match(/[.,]/g) ?? [];
  const last = separators.at(-1);
  const index = last == null ? -1 : body.lastIndexOf(last);
  const integer = index < 0 ? body : body.slice(0, index);
  const fraction = index < 0 ? '' : body.slice(index + 1);

  // Keep the documented convention for ambiguous forms such as 1,500 and 1.500.
  const usesGrouping =
    separators.length > 1
      ? separators.every((separator) => separator === last)
      : LEADING_GROUP.test(integer) && GROUP.test(fraction);
  if (usesGrouping || index < 0) return ungroup(body);
  if (!/^\d+$/.test(fraction) || (last != null && integer.includes(last))) return null;
  const digits = ungroup(integer);
  return digits == null ? null : `${digits || '0'}.${fraction}`;
}

function unparseable(): ExtractionError {
  return new ExtractionError('Unparseable invoice number or amount', 'number_unparseable');
}

/** Parse a single written decimal with optional currency, grouping, and an accounting sign. */
export function parseDecimal(input: string | null | undefined, scale = 2): string | null {
  if (input == null) return null;

  let text = input
    .trim()
    .replace(/[\u00a0\u2007\u2009\u200a\u202f\u3000]/g, ' ')
    .replace(/−/g, '-');
  const accounting = text.startsWith('(') && text.endsWith(')');
  if (accounting) text = text.slice(1, -1).trim();

  const firstDigit = text.search(/\d/);
  if (firstDigit < 0) throw unparseable();

  const start = firstDigit > 0 && /[.,]/.test(text[firstDigit - 1]) ? firstDigit - 1 : firstDigit;
  let end = text.length;
  while (!/\d/.test(text[end - 1])) end -= 1;

  const before = text.slice(0, start).trim();
  const sign = before.match(/^[+-]|[+-]$/)?.[0];
  const prefix = sign ? before.replace(/^[+-]|[+-]$/, '').trim() : before;
  const suffix = text.slice(end).trim();
  const body = text.slice(start, end);
  const magnitude = /^[\d., ]+$/.test(body) ? parseMagnitude(body) : null;
  if (
    (accounting && sign) ||
    (prefix && suffix) ||
    (prefix && !toIsoCurrency(prefix)) ||
    (suffix && !toIsoCurrency(suffix)) ||
    magnitude == null
  ) {
    throw unparseable();
  }

  const value = new Decimal(`${accounting || sign === '-' ? '-' : ''}${magnitude}`);
  // Match the persisted NUMERIC(18, scale) columns before making a business decision.
  if (value.decimalPlaces() > scale || value.abs().gte(`1e${18 - scale}`)) {
    throw new ExtractionError(
      'Invoice number or amount exceeds supported precision',
      'number_out_of_range',
    );
  }
  return value.toFixed();
}
