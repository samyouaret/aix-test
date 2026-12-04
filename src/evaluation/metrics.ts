import Decimal from 'decimal.js';
import type {
  BusinessDecision,
  LineItem,
  NormalizedExtraction,
  RejectionCause,
} from '../invoices/domain/contract';
import type { GroundTruth, GroundTruthLineItem } from './dataset.loader';

export const COMPARED_FIELDS = [
  'supplier_name',
  'invoice_number',
  'invoice_date',
  'currency',
  'total',
  'tax_amount',
  'line_items',
  'status',
] as const;

export type ComparedField = (typeof COMPARED_FIELDS)[number];

export interface InvoiceComparisonInput {
  normalized: NormalizedExtraction;
  decision: BusinessDecision;
}

export interface SampleComparison {
  fields: Record<ComparedField, boolean>;
  /** Meaningful only for rejected invoices; true when not applicable. */
  rejectionCauseCorrect: boolean;
}

export interface FieldAccuracy {
  field: ComparedField;
  correct: number;
  total: number;
  accuracy: number;
}

function normalizeText(value: string | null): string | null {
  if (value == null) return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > 0 ? text : null;
}

export function textEqual(actual: string | null, expected: string | null): boolean {
  return normalizeText(actual) === normalizeText(expected);
}

/** Numeric comparison (never string comparison): "1842.30" == 1842.3. */
export function decimalEqual(actual: string | null, expected: number | null): boolean {
  if (expected == null) return actual == null;
  if (actual == null) return false;
  try {
    return new Decimal(actual).equals(expected);
  } catch {
    return false;
  }
}

/** A line item is correct only when every field matches; the invoice's lines must all match. */
export function lineItemsEqual(actual: LineItem[], expected: GroundTruthLineItem[]): boolean {
  if (actual.length !== expected.length) return false;
  return actual.every((item, index) => {
    const target = expected[index];
    return (
      textEqual(item.description, target.description) &&
      decimalEqual(item.quantity, target.quantity) &&
      decimalEqual(item.unitPrice, target.unit_price) &&
      decimalEqual(item.amount, target.amount)
    );
  });
}

/** Map the expected free-text reason to a stable cause code for comparison. */
export function expectedRejectionCause(reason: string | null): RejectionCause | null {
  const text = reason?.trim().toLowerCase();
  if (!text) return null;
  if (text.includes('add up')) return 'arithmetic_mismatch';
  if (text.includes('not a valid date')) return 'invalid_date';
  if (text.includes('not a recognized iso 4217 code')) return 'invalid_currency';
  if (!text.includes('missing')) return null;
  if (text.includes('supplier')) return 'missing_supplier_name';
  if (text.includes('invoice date')) return 'missing_invoice_date';
  if (text.includes('invoice number')) return 'missing_invoice_number';
  if (text.includes('currency')) return 'missing_currency';
  if (text.includes('total')) return 'missing_total';
  return null;
}

export function compareInvoice(
  actual: InvoiceComparisonInput,
  expected: GroundTruth,
): SampleComparison {
  const n = actual.normalized;
  const fields: Record<ComparedField, boolean> = {
    supplier_name: textEqual(n.supplierName, expected.supplier_name),
    invoice_number: textEqual(n.invoiceNumber, expected.invoice_number),
    invoice_date: n.invoiceDate === expected.invoice_date,
    currency: n.currency === expected.currency,
    total: decimalEqual(n.total, expected.total),
    tax_amount: decimalEqual(n.taxAmount, expected.tax_amount),
    line_items: lineItemsEqual(n.lineItems, expected.line_items),
    status: actual.decision.status === expected.status,
  };

  const expectedCause = expectedRejectionCause(expected.rejection_reason);
  const rejectionCauseCorrect =
    expected.status !== 'rejected' ||
    (actual.decision.status === 'rejected' &&
      expectedCause != null &&
      actual.decision.cause === expectedCause);

  return { fields, rejectionCauseCorrect };
}

export function emptyFields(): Record<ComparedField, boolean> {
  return {
    supplier_name: false,
    invoice_number: false,
    invoice_date: false,
    currency: false,
    total: false,
    tax_amount: false,
    line_items: false,
    status: false,
  };
}

export function fieldAccuracies(
  comparisons: Array<{ fields: Record<ComparedField, boolean> }>,
): FieldAccuracy[] {
  return COMPARED_FIELDS.map((field) => {
    const correct = comparisons.filter((c) => c.fields[field]).length;
    const total = comparisons.length;
    return { field, correct, total, accuracy: total === 0 ? 0 : correct / total };
  });
}
