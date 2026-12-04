import type { ExtractionResult } from '../../src/ai/extraction-pipeline';
import { normalizeExtraction } from '../../src/ai/normalize';
import type { BusinessDecision, InvoiceExtraction } from '../../src/invoices/domain/contract';

/** A valid extraction modeled on invoice_01 (sums correctly). */
export function makeRawExtraction(overrides: Partial<InvoiceExtraction> = {}): InvoiceExtraction {
  return {
    supplier_name: 'Example Stationery Co.',
    invoice_number: 'INV-2026-0142',
    invoice_date: '2026-10-05',
    currency: 'SAR',
    total: '1842.30',
    tax_amount: '240.30',
    line_items: [
      { description: 'A4 copy paper', quantity: '12', unit_price: '89.00', amount: '1068.00' },
      { description: 'Blue pens', quantity: '4', unit_price: '37.50', amount: '150.00' },
      { description: 'Desk organiser', quantity: '6', unit_price: '64.00', amount: '384.00' },
    ],
    ...overrides,
  };
}

export function makeExtractionResult(overrides: Partial<InvoiceExtraction> = {}): ExtractionResult {
  const raw = makeRawExtraction(overrides);
  return {
    raw,
    normalized: normalizeExtraction(raw),
    model: 'fake-model',
    promptVersion: 'extraction-v2',
    attempts: 1,
    usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
  };
}

export const ACCEPTED_DECISION: BusinessDecision = {
  status: 'accepted',
  cause: null,
  rejectionReason: null,
};
