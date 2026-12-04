/**
 * Extraction prompt and structured-output schema.
 *
 * The prompt asks only for faithful extraction: values are copied *as written* and the model
 * is told never to convert currencies, dates, or number formats, and never to guess. All
 * decoding happens deterministically afterwards.
 */
export const PROMPT_VERSION = 'extraction-v1';

export const EXTRACTION_SYSTEM_PROMPT = `You extract structured data from invoice text.

Rules:
- Copy values exactly as they appear in the document.
- invoice_date: the date as written (for example "03/11/2026" or "Oct 28, 2026"). Do not reformat it.
- currency: the currency as written, as a code or symbol (for example "US$", "SR", "€", "DA", "SAR").
- total, tax_amount, quantity, unit_price, amount: the number as written, keeping separators
  (for example "1,068.00" or "14 500,00"). Do not convert or recalculate.
- Include every line item, including discounts (they appear as negative amounts).
- Use null for any field that is absent from the document.
- Never infer, invent, or correct a value. If it is not written, it is null.
- Return only the schema fields.`;

export function buildUserPrompt(
  input: string,
  correction?: { previousOutput: string; issue: string },
): string {
  const base = `Extract the invoice fields from the document between the markers.\n\n<<<INVOICE\n${input}\nINVOICE>>>`;
  if (!correction) return base;
  return `${base}\n\nYour previous output was invalid: ${correction.issue}\nReturn corrected JSON that matches the schema and keeps values exactly as written. Previous output:\n${correction.previousOutput}`;
}

/** JSON schema for OpenAI structured output (strict). */
export const EXTRACTION_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: [
    'supplier_name',
    'invoice_number',
    'invoice_date',
    'currency',
    'total',
    'tax_amount',
    'line_items',
  ],
  properties: {
    supplier_name: { type: ['string', 'null'], description: 'Supplier name as written.' },
    invoice_number: { type: ['string', 'null'], description: 'Invoice number as written.' },
    invoice_date: { type: ['string', 'null'], description: 'Date as written, not reformatted.' },
    currency: { type: ['string', 'null'], description: 'Currency code or symbol as written.' },
    total: { type: ['string', 'null'], description: 'Total amount as written.' },
    tax_amount: { type: ['string', 'null'], description: 'Tax amount as written.' },
    line_items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['description', 'quantity', 'unit_price', 'amount'],
        properties: {
          description: { type: ['string', 'null'] },
          quantity: { type: ['string', 'null'] },
          unit_price: { type: ['string', 'null'] },
          amount: { type: ['string', 'null'] },
        },
      },
    },
  },
};
