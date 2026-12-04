import type {
  InvoiceExtraction,
  LineItem,
  NormalizedExtraction,
} from '../invoices/domain/contract';
import { toIsoCurrency } from '../invoices/domain/currency';
import { parseDate } from '../invoices/domain/dates';
import { parseDecimal } from '../invoices/domain/numbers';

function cleanText(value: string | null): string | null {
  if (value == null) return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > 0 ? text : null;
}

function normalizeLineItem(item: InvoiceExtraction['line_items'][number]): LineItem {
  return {
    description: cleanText(item.description),
    quantity: parseDecimal(item.quantity, 4),
    unitPrice: parseDecimal(item.unit_price, 4),
    amount: parseDecimal(item.amount),
  };
}

/**
 * Deterministic normalization of a validated raw extraction. No LLM involvement: currency
 * symbols → ISO codes, written dates → ISO dates (or null if invalid), locale numbers →
 * canonical decimals. Throws ExtractionError when a present number is invalid or cannot be stored exactly.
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
