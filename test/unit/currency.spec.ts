import { toIsoCurrency } from '../../src/domain/currency';

describe('toIsoCurrency', () => {
  it.each([
    ['US$', 'USD'],
    ['$', 'USD'],
    ['USD', 'USD'],
    ['SR', 'SAR'],
    ['SAR', 'SAR'],
    ['€', 'EUR'],
    ['EUR', 'EUR'],
    ['DA', 'DZD'],
    ['DZD', 'DZD'],
    ['gbp', 'GBP'],
  ])('maps %s to %s', (input, expected) => {
    expect(toIsoCurrency(input)).toBe(expected);
  });

  it.each([['XYZ'], ['ZZZ'], [''], ['   ']])('returns null for unknown %s', (input) => {
    expect(toIsoCurrency(input)).toBeNull();
  });

  it('returns null for null/undefined', () => {
    expect(toIsoCurrency(null)).toBeNull();
    expect(toIsoCurrency(undefined)).toBeNull();
  });
});
