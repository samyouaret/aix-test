import { normalizeExtraction } from '../ai/normalize';
import { evaluateInvoice } from '../invoices/domain/business';
import type { InvoiceExtraction } from '../invoices/domain/contract';
import type { GroundTruth } from './dataset.loader';
import {
  compareInvoice,
  decimalEqual,
  expectedRejectionCause,
  fieldAccuracies,
  lineItemsEqual,
  textEqual,
} from './metrics';
import { makeRawExtraction } from '../../test/helpers/fixtures';

const EXPECTED: GroundTruth = {
  file: 'invoice_01.txt',
  status: 'accepted',
  rejection_reason: null,
  supplier_name: 'Example Stationery Co.',
  invoice_number: 'INV-2026-0142',
  invoice_date: '2026-10-05',
  currency: 'SAR',
  total: 1842.3,
  tax_amount: 240.3,
  line_items: [
    { description: 'A4 copy paper', quantity: 12, unit_price: 89, amount: 1068 },
    { description: 'Blue pens', quantity: 4, unit_price: 37.5, amount: 150 },
    { description: 'Desk organiser', quantity: 6, unit_price: 64, amount: 384 },
  ],
};

function compare(raw: InvoiceExtraction, expected: GroundTruth = EXPECTED) {
  const normalized = normalizeExtraction(raw);
  const decision = evaluateInvoice(raw, normalized);
  return compareInvoice({ normalized, decision }, expected);
}

describe('metrics', () => {
  it('compares numerically, not as strings', () => {
    expect(decimalEqual('1842.3', 1842.3)).toBe(true);
    expect(decimalEqual('1842.30', 1842.3)).toBe(true);
    expect(decimalEqual(null, null)).toBe(true);
    expect(decimalEqual('0', null)).toBe(false);
    expect(decimalEqual(null, 0)).toBe(false);
  });

  it('normalizes whitespace for text comparison', () => {
    expect(textEqual('  Example   Stationery Co. ', 'Example Stationery Co.')).toBe(true);
    expect(textEqual(null, '')).toBe(true);
    expect(textEqual('a', 'b')).toBe(false);
  });

  it('requires every field of every line item to match', () => {
    const good = normalizeExtraction(makeRawExtraction()).lineItems;
    expect(lineItemsEqual(good, EXPECTED.line_items)).toBe(true);
    const bad = good.map((item, i) => (i === 1 ? { ...item, amount: '151.00' } : item));
    expect(lineItemsEqual(bad, EXPECTED.line_items)).toBe(false);
    expect(lineItemsEqual(good.slice(0, 2), EXPECTED.line_items)).toBe(false);
  });

  it('marks a fully matching extraction as correct on every field', () => {
    const comparison = compare(makeRawExtraction());
    expect(comparison.fields).toEqual({
      supplier_name: true,
      invoice_number: true,
      invoice_date: true,
      currency: true,
      total: true,
      tax_amount: true,
      line_items: true,
      status: true,
    });
    expect(comparison.rejectionCauseCorrect).toBe(true);
  });

  it('flags a mismatched field', () => {
    const comparison = compare(makeRawExtraction({ total: '1842.31' }));
    expect(comparison.fields.total).toBe(false);
    expect(comparison.fields.status).toBe(false);
  });

  it('maps expected rejection reasons to cause codes', () => {
    expect(expectedRejectionCause('Line items plus tax do not add up to the stated total.')).toBe(
      'arithmetic_mismatch',
    );
    expect(expectedRejectionCause('Invoice date is not a valid date.')).toBe('invalid_date');
    expect(expectedRejectionCause('Required field missing: invoice number.')).toBe(
      'missing_invoice_number',
    );
    expect(expectedRejectionCause(null)).toBeNull();
  });

  it('requires a known rejection cause and a rejected outcome', () => {
    const expected = {
      ...EXPECTED,
      status: 'rejected' as const,
      rejection_reason: 'Required field missing: invoice date.',
    };
    expect(compare(makeRawExtraction(), expected).rejectionCauseCorrect).toBe(false);
    const missingDate = makeRawExtraction({ invoice_date: null });
    expect(compare(missingDate, expected).rejectionCauseCorrect).toBe(true);
    expect(
      compare(missingDate, { ...expected, rejection_reason: 'Unknown reason' })
        .rejectionCauseCorrect,
    ).toBe(false);
    expect(
      compare(makeRawExtraction(), { ...expected, rejection_reason: 'Unknown reason' })
        .rejectionCauseCorrect,
    ).toBe(false);
  });

  it('computes per-field accuracy', () => {
    const good = compare(makeRawExtraction());
    const bad = compare(makeRawExtraction({ currency: 'USD' }));
    const accuracies = fieldAccuracies([good, bad]);
    const currency = accuracies.find((a) => a.field === 'currency');
    expect(currency).toEqual({ field: 'currency', correct: 1, total: 2, accuracy: 0.5 });
  });
});
