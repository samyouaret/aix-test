import type { InvoiceOutcome, InvoiceResult, LineItem, RejectionCause } from '../domain/contract';
import type { StoredInvoice } from './db/repository';

/** Map a persisted invoice + line items to the API-facing result. */
export function toInvoiceResult(stored: StoredInvoice): InvoiceResult {
  const { invoice, lineItems } = stored;
  return {
    id: invoice.id,
    status: invoice.status as InvoiceOutcome,
    rejectionReason: invoice.rejectionReason,
    rejectionCause: (invoice.rejectionCause as RejectionCause | null) ?? null,
    failureCode: invoice.failureCode,
    supplierName: invoice.supplierName,
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: invoice.invoiceDate,
    currency: invoice.currency,
    total: invoice.total,
    taxAmount: invoice.taxAmount,
    lineItems: lineItems.map(
      (row): LineItem => ({
        description: row.description,
        quantity: row.quantity,
        unitPrice: row.unitPrice,
        amount: row.amount,
      }),
    ),
    model: invoice.model,
    promptVersion: invoice.promptVersion,
    inputHash: invoice.inputHash,
    createdAt: invoice.createdAt.toISOString(),
  };
}
