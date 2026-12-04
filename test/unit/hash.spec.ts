import { sha256Hex } from '../../src/invoices/hash';

describe('sha256Hex', () => {
  it('matches the known SHA-256 of "abc"', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('is deterministic and input-sensitive', () => {
    expect(sha256Hex('invoice')).toBe(sha256Hex('invoice'));
    expect(sha256Hex('invoice')).not.toBe(sha256Hex('invoice '));
  });
});
