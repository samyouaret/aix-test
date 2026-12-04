import type { InvoiceExtraction } from '../domain/contract';
import { ExtractionError } from '../domain/errors';
import { invoiceExtractionSchema } from '../domain/schema';

/**
 * Parse and structurally validate raw provider output. LLM output is untrusted:
 *   - empty content            → empty_response
 *   - non-JSON content         → malformed_json
 *   - JSON that fails Zod      → schema_mismatch
 */
export function parseExtractionOutput(rawText: string): InvoiceExtraction {
  const text = rawText.trim();
  if (text.length === 0) {
    throw new ExtractionError('Model returned an empty response', 'empty_response');
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ExtractionError('Model returned malformed JSON', 'malformed_json');
  }

  const parsed = invoiceExtractionSchema.safeParse(json);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ExtractionError(
      `Model output does not match the expected schema (${detail})`,
      'schema_mismatch',
    );
  }

  return parsed.data;
}
