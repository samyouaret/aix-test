import type { InvoiceExtraction } from '../invoices/domain/contract';
import { ExtractionError } from '../invoices/domain/errors';
import { invoiceExtractionSchema } from '../invoices/domain/schema';

/** Some JSON-mode models wrap output in a markdown fence; strip it before parsing. */
function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Parse and structurally validate raw provider output. LLM output is untrusted:
 *   - empty content            → empty_response
 *   - non-JSON content         → malformed_json
 *   - JSON that fails Zod      → schema_mismatch
 */
export function parseExtractionOutput(rawText: string): InvoiceExtraction {
  const text = stripCodeFence(rawText);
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
