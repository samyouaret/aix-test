/**
 * Domain contracts.
 *
 * Two shapes are deliberately kept separate:
 *
 * 1. `InvoiceExtraction` — the *raw* provider output, treated as untrusted input. Every field
 *    is a free-form string (or null) exactly as it appears on the document. Parsing/decoding
 *    (locale numbers, dates, currency symbols) happens in deterministic code, never in the LLM.
 * 2. `NormalizedExtraction` — the same data after deterministic normalization: ISO dates,
 *    ISO 4217 currency, canonical decimal strings.
 *
 * The LLM never decides `status` or `rejection_reason`; those are produced by business rules.
 */

/** A line item as extracted from the document, before normalization. */
export interface RawLineItem {
  description: string | null;
  quantity: string | null;
  unit_price: string | null;
  amount: string | null;
}

/** Raw extraction returned by the AI provider. Untrusted input. */
export interface InvoiceExtraction {
  supplier_name: string | null;
  invoice_number: string | null;
  /** Date as written on the document, e.g. "03/11/2026" or "18 November 2026". */
  invoice_date: string | null;
  /** Currency as written, e.g. "US$", "SR", "€", "DA", "SAR". */
  currency: string | null;
  total: string | null;
  tax_amount: string | null;
  line_items: RawLineItem[];
}

/** A line item after normalization (canonical decimals). */
export interface LineItem {
  description: string | null;
  quantity: string | null;
  unitPrice: string | null;
  amount: string | null;
}

/** Extraction after deterministic normalization, before business validation. */
export interface NormalizedExtraction {
  supplierName: string | null;
  invoiceNumber: string | null;
  /** ISO `YYYY-MM-DD`, or null when the written date is not a real calendar date. */
  invoiceDate: string | null;
  /** ISO 4217 code (e.g. "SAR"), or null when it cannot be resolved. */
  currency: string | null;
  /** Canonical decimal string (e.g. "1842.30"). */
  total: string | null;
  taxAmount: string | null;
  lineItems: LineItem[];
}

/** Application-level outcome after business validation. */
export type InvoiceStatus = 'accepted' | 'rejected';

/** Persisted outcome: a business decision, or a technical failure. */
export const INVOICE_OUTCOMES = ['accepted', 'rejected', 'failed'] as const;
export type InvoiceOutcome = (typeof INVOICE_OUTCOMES)[number];

/**
 * Stable rejection causes. The human-readable wording may change, but these codes are what
 * evaluation compares, so a rejection's *cause* stays identifiable.
 */
export const REJECTION_CAUSES = [
  'missing_supplier_name',
  'missing_invoice_number',
  'missing_invoice_date',
  'invalid_date',
  'missing_currency',
  'invalid_currency',
  'missing_total',
  'arithmetic_mismatch',
] as const;
export type RejectionCause = (typeof REJECTION_CAUSES)[number];

/** Result of applying deterministic business rules to a normalized extraction. */
export interface BusinessDecision {
  status: InvoiceStatus;
  cause: RejectionCause | null;
  rejectionReason: string | null;
}

/** API-facing representation of a processed invoice. */
export interface InvoiceResult {
  id: string;
  status: InvoiceOutcome;
  rejectionReason: string | null;
  rejectionCause: RejectionCause | null;
  failureCode: string | null;
  supplierName: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  currency: string | null;
  total: string | null;
  taxAmount: string | null;
  lineItems: LineItem[];
  model: string;
  promptVersion: string;
  inputHash: string;
  createdAt: string;
}
