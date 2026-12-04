import { normalizeExtraction } from '../../ai/normalize';
import { evaluateInvoice } from './business';
import type { InvoiceExtraction } from './contract';
import { makeRawExtraction } from '../../../test/helpers/fixtures';

function decide(overrides: Partial<InvoiceExtraction>) {
  const raw = makeRawExtraction(overrides);
  return evaluateInvoice(raw, normalizeExtraction(raw));
}

describe('evaluateInvoice', () => {
  it('accepts a consistent invoice', () => {
    const decision = decide({});
    expect(decision).toEqual({ status: 'accepted', cause: null, rejectionReason: null });
  });

  it('accepts negative line items (discounts) in the sum', () => {
    const decision = decide({
      total: '100.00',
      tax_amount: '10.00',
      line_items: [
        { description: 'Service', quantity: '1', unit_price: '100.00', amount: '100.00' },
        { description: 'Discount', quantity: '1', unit_price: '-10.00', amount: '-10.00' },
      ],
    });
    expect(decision.status).toBe('accepted');
  });

  it('does decimal arithmetic without floating-point error', () => {
    const decision = decide({
      total: '0.30',
      tax_amount: '0',
      line_items: [
        { description: 'a', quantity: '1', unit_price: '0.10', amount: '0.10' },
        { description: 'b', quantity: '1', unit_price: '0.20', amount: '0.20' },
      ],
    });
    expect(decision.status).toBe('accepted');
  });

  it('keeps cents exact when large intermediate sums cancel', () => {
    const line = (amount: string) => ({
      description: 'Item',
      quantity: '1',
      unit_price: null,
      amount,
    });
    const decision = decide({
      total: '0.01',
      tax_amount: '0',
      line_items: [
        ...Array.from({ length: 101 }, () => line('9999999999999999.99')),
        ...Array.from({ length: 101 }, () => line('-9999999999999999.99')),
        line('0.01'),
      ],
    });
    expect(decision.status).toBe('accepted');
  });

  it('rejects when line items plus tax do not equal the total', () => {
    expect(decide({ total: '9999.00' })).toMatchObject({
      status: 'rejected',
      cause: 'arithmetic_mismatch',
    });
  });

  it('rejects when a line item amount is missing', () => {
    const decision = decide({
      line_items: [{ description: 'x', quantity: '1', unit_price: '100', amount: null }],
      total: '110.00',
      tax_amount: '10.00',
    });
    expect(decision.cause).toBe('arithmetic_mismatch');
  });

  it('rejects an invalid date', () => {
    expect(decide({ invoice_date: '31/02/2026' })).toMatchObject({
      status: 'rejected',
      cause: 'invalid_date',
    });
  });

  it.each([
    [{ invoice_date: null }, 'missing_invoice_date'],
    [{ invoice_number: null }, 'missing_invoice_number'],
    [{ supplier_name: null }, 'missing_supplier_name'],
    [{ currency: null }, 'missing_currency'],
    [{ currency: 'XYZ' }, 'invalid_currency'],
    [{ total: null }, 'missing_total'],
  ] as const)('rejects %j with cause %s', (overrides, cause) => {
    expect(decide(overrides).cause).toBe(cause);
  });
});
