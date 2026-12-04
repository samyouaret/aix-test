import { z } from 'zod';
import type { InvoiceExtraction } from './contract';

/**
 * Structural (layer 1) validation of the raw provider output.
 *
 * This validates *shape* only: the provider must return every key, as a string or null.
 * `.strict()` rejects unknown keys so schema drift fails loudly rather than silently.
 */
const rawLineItemSchema = z
  .object({
    description: z.string().nullable(),
    quantity: z.string().nullable(),
    unit_price: z.string().nullable(),
    amount: z.string().nullable(),
  })
  .strict();

const objectSchema = z
  .object({
    supplier_name: z.string().nullable(),
    invoice_number: z.string().nullable(),
    invoice_date: z.string().nullable(),
    currency: z.string().nullable(),
    total: z.string().nullable(),
    tax_amount: z.string().nullable(),
    line_items: z.array(rawLineItemSchema),
  })
  .strict();

/** Compile-time guarantee that the schema's output matches the domain contract. */
export const invoiceExtractionSchema: z.ZodType<InvoiceExtraction> = objectSchema;

export { rawLineItemSchema };
