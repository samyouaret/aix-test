import type { InvoiceExtraction, NormalizedExtraction } from '../invoices/domain/contract';
import { ExtractionError } from '../invoices/domain/errors';
import { parseExtractionOutput } from './extraction-parser';
import { normalizeExtraction } from './normalize';
import { PROMPT_VERSION } from './prompts/extraction';
import type {
  AiProvider,
  ExtractionRequest,
  ExtractionResponse,
  TokenUsage,
} from './provider/provider';

/** Output failures that justify a single, controlled correction attempt. */
const CORRECTABLE_CODES = new Set([
  'empty_response',
  'malformed_json',
  'schema_mismatch',
  'number_unparseable',
]);

export interface ExtractionResult {
  raw: InvoiceExtraction;
  normalized: NormalizedExtraction;
  model: string;
  promptVersion: string;
  attempts: number;
  usage: TokenUsage;
}

/** Usage/attempts attached to a thrown ExtractionError, so failures still report cost. */
export interface ExtractionFailureDetails {
  attempts: number;
  usage: TokenUsage;
}

function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens,
  };
}

function attachFailure(error: unknown, details: ExtractionFailureDetails): void {
  if (error instanceof ExtractionError) {
    Object.assign(error, details);
  }
}

/**
 * Extraction orchestration for a single document: call the provider, parse + structurally
 * validate, then normalize. On a correctable output failure it makes at most ONE correction
 * attempt (re-prompting with the previous output and the problem). Provider transport errors
 * are NOT retried (deferred trade-off) — they propagate as ProviderError.
 */
export class ExtractionPipeline {
  constructor(private readonly provider: AiProvider) {}

  async run(input: string): Promise<ExtractionResult> {
    const first = await this.provider.extract({ input });
    try {
      return this.build(first, 1, first.usage);
    } catch (error) {
      if (!this.isCorrectable(error)) throw error;

      const correction: ExtractionRequest = {
        input,
        correction: { previousOutput: first.rawText, issue: (error as ExtractionError).message },
      };
      const second = await this.provider.extract(correction);
      const totalUsage = addUsage(first.usage, second.usage);
      try {
        return this.build(second, 2, totalUsage);
      } catch (secondError) {
        attachFailure(secondError, { attempts: 2, usage: totalUsage });
        throw secondError;
      }
    }
  }

  private build(
    response: ExtractionResponse,
    attempts: number,
    usage: TokenUsage,
  ): ExtractionResult {
    const raw = parseExtractionOutput(response.rawText);
    const normalized = normalizeExtraction(raw);
    return {
      raw,
      normalized,
      model: response.model,
      promptVersion: PROMPT_VERSION,
      attempts,
      usage,
    };
  }

  private isCorrectable(error: unknown): boolean {
    return error instanceof ExtractionError && CORRECTABLE_CODES.has(error.code);
  }
}
