import { parseDate } from '../../src/domain/dates';

describe('parseDate', () => {
  it.each([
    ['2026-10-05', '2026-10-05'],
    ['03/11/2026', '2026-11-03'],
    ['12.11.2026', '2026-11-12'],
    ['18 November 2026', '2026-11-18'],
    ['Oct 28, 2026', '2026-10-28'],
    ['14 October 2026', '2026-10-14'],
    ['2026-02-29', null], // 2026 is not a leap year
  ])('parses %s as %s', (input, expected) => {
    expect(parseDate(input)).toBe(expected);
  });

  it.each([['31/02/2026'], ['2026-02-30'], ['not a date'], [''], ['   ']])(
    'returns null for invalid value %s',
    (input) => {
      expect(parseDate(input)).toBeNull();
    },
  );

  it('returns null for null/undefined', () => {
    expect(parseDate(null)).toBeNull();
    expect(parseDate(undefined)).toBeNull();
  });
});
