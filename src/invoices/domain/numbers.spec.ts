import { parseDecimal } from './numbers';

describe('parseDecimal', () => {
  it.each([
    ['1,068.00', '1068'],
    ['150.00', '150'],
    ['14 500,00', '14500'],
    ['3 200,00', '3200'],
    ['0.08', '0.08'],
    ['2.30', '2.3'],
    ['18450', '18450'],
    ['-50.00', '-50'],
    ['2,300.00', '2300'],
    ['1,234,567', '1234567'],
    ['SAR 1,260.00', '1260'],
    ['1.500', '1500'],
    ['(50.00)', '-50'],
    ['(14 500,00 DA)', '-14500'],
    ['−$50.00', '-50'],
    ['1.234.567,89', '1234567.89'],
    ['.50', '0.5'],
    ['9,999,999,999,999,999.99', '9999999999999999.99'],
  ])('parses %s as %s', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it('treats non-breaking space as a thousands separator', () => {
    const nbsp = String.fromCharCode(0x00a0);
    expect(parseDecimal(`14${nbsp}500,00`)).toBe('14500');
  });

  it('returns null for null/undefined', () => {
    expect(parseDecimal(null)).toBeNull();
    expect(parseDecimal(undefined)).toBeNull();
  });

  it.each(['N/A', '', '   ', '12abc34', '--5', '1e3', '1.2.3', '1,2,3.45', '1 2.00', '12 34,00'])(
    'rejects a present but malformed value %j',
    (input) => {
      expect(() => parseDecimal(input)).toThrow(
        expect.objectContaining({ code: 'number_unparseable' }),
      );
    },
  );

  it.each(['0.125', '0.0049', '10000000000000000.00'])(
    'rejects a monetary value that cannot be stored exactly (%s)',
    (input) => {
      expect(() => parseDecimal(input)).toThrow(
        expect.objectContaining({ code: 'number_out_of_range' }),
      );
    },
  );

  it('allows up to four decimals for quantity and unit price', () => {
    expect(parseDecimal('0.125', 4)).toBe('0.125');
    expect(parseDecimal('0.0049', 4)).toBe('0.0049');
    expect(() => parseDecimal('0.00001', 4)).toThrow(
      expect.objectContaining({ code: 'number_out_of_range' }),
    );
  });
});
