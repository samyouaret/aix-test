import { ExtractionError } from '../../src/domain/errors';
import { parseDecimal } from '../../src/domain/numbers';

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
  ])('parses %s as %s', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it('treats non-breaking space as a thousands separator', () => {
    const nbsp = String.fromCharCode(0x00a0);
    expect(parseDecimal(`14${nbsp}500,00`)).toBe('14500');
  });

  it.each([['N/A'], [''], ['   '], ['no digits here']])('returns null for %s', (input) => {
    expect(parseDecimal(input)).toBeNull();
  });

  it('returns null for null/undefined', () => {
    expect(parseDecimal(null)).toBeNull();
    expect(parseDecimal(undefined)).toBeNull();
  });

  it('throws an ExtractionError when digits are present but unparseable', () => {
    expect(() => parseDecimal('--5')).toThrow(ExtractionError);
    try {
      parseDecimal('--5');
    } catch (error) {
      expect((error as ExtractionError).code).toBe('number_unparseable');
    }
  });
});
