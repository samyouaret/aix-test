import Decimal from 'decimal.js';
import type {
  BusinessDecision,
  InvoiceExtraction,
  NormalizedExtraction,
  RejectionCause,
} from './contract';

/**
 * Deterministic business validation (spec §5, layer 2). Pure and provider-agnostic: it never
 * calls an LLM and never decides whether its own extraction is "faithful".
 *
 * An invoice is accepted when:
 *   - supplier name, invoice number, invoice date, currency and total are present;
 *   - the written invoice date is a real calendar date;
 *   - the currency resolves to a known ISO 4217 code;
 *   - sum(line item amounts) + tax_amount == total, exactly, in decimal arithmetic.
 *
 * Money is never adjusted to make the arithmetic pass.
 */
// Eighteen digits per stored amount and up to ten digits for the number of array elements.
const InvoiceDecimal = Decimal.clone({ precision: 30 });

const REASONS: Record<RejectionCause, string> = {
  missing_supplier_name: 'Required field missing: supplier name.',
  missing_invoice_number: 'Required field missing: invoice number.',
  missing_invoice_date: 'Required field missing: invoice date.',
  invalid_date: 'Invoice date is not a valid date.',
  missing_currency: 'Required field missing: currency.',
  invalid_currency: 'Currency is not a recognized ISO 4217 code.',
  missing_total: 'Required field missing: total.',
  arithmetic_mismatch: 'Line items plus tax do not add up to the stated total.',
};

function reject(cause: RejectionCause): BusinessDecision {
  return { status: 'rejected', cause, rejectionReason: REASONS[cause] };
}

function hasText(value: string | null): boolean {
  return value != null && value.trim().length > 0;
}

export function evaluateInvoice(
  raw: InvoiceExtraction,
  normalized: NormalizedExtraction,
): BusinessDecision {
  if (normalized.supplierName == null) return reject('missing_supplier_name');
  if (normalized.invoiceNumber == null) return reject('missing_invoice_number');

  if (!hasText(raw.invoice_date)) return reject('missing_invoice_date');
  if (normalized.invoiceDate == null) return reject('invalid_date');

  if (!hasText(raw.currency)) return reject('missing_currency');
  if (normalized.currency == null) return reject('invalid_currency');

  if (normalized.total == null) return reject('missing_total');

  // Arithmetic check: every line must have an amount we can sum.
  if (normalized.lineItems.some((item) => item.amount == null)) {
    return reject('arithmetic_mismatch');
  }
  const lineSum = normalized.lineItems.reduce(
    (acc, item) => acc.plus(item.amount as string),
    new InvoiceDecimal(0),
  );
  // A missing tax amount is treated as zero for the check; the stated total is never altered.
  const tax = new InvoiceDecimal(normalized.taxAmount ?? '0');
  const total = new InvoiceDecimal(normalized.total);
  if (!lineSum.plus(tax).equals(total)) return reject('arithmetic_mismatch');

  return { status: 'accepted', cause: null, rejectionReason: null };
}
