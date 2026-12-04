import type { InvoiceExtraction, LineItem, NormalizedExtraction } from '../domain/contract';
import { toIsoCurrency } from '../domain/currency';
import { parseDate } from '../domain/dates';
import { parseDecimal } from '../domain/numbers';

function cleanText(value: string | null): string | null {
  if (value == null) return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > 0 ? text : null;
}

function normalizeLineItem(item: InvoiceExtraction['line_items'][number]): LineItem {
  return {
    description: cleanText(item.description),
    quantity: parseDecimal(item.quantity),
    unitPrice: parseDecimal(item.unit_price),
    amount: parseDecimal(item.amount),
  };
}

/**
 * Deterministic normalization of a validated raw extraction. No LLM involvement: currency
 * symbols → ISO codes, written dates → ISO dates (or null if invalid), locale numbers →
 * canonical decimals. Throws ExtractionError only when a number is present but unparseable.
 */
export function normalizeExtraction(raw: InvoiceExtraction): NormalizedExtraction {
  return {
    supplierName: cleanText(raw.supplier_name),
    invoiceNumber: cleanText(raw.invoice_number),
    invoiceDate: parseDate(raw.invoice_date),
    currency: toIsoCurrency(raw.currency),
    total: parseDecimal(raw.total),
    taxAmount: parseDecimal(raw.tax_amount),
    lineItems: raw.line_items.map(normalizeLineItem),
  };
}
