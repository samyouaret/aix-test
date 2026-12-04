import type { InvoiceExtraction, NormalizedExtraction } from '../invoices/domain/contract';
import { AppError, ExtractionError } from '../invoices/domain/errors';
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

/** Usage and attempts attached to a classified failure for evaluation. */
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
  if (error instanceof AppError) {
    Object.assign(error, details);
  }
}

/**
 * Extraction orchestration for a single document: call the provider, parse + structurally
 * validate, then normalize. On a correctable output failure it makes at most ONE correction
 * attempt (re-prompting with the previous output and the problem). The provider SDK
 * owns transport retries.
 */
export class ExtractionPipeline {
  constructor(private readonly provider: AiProvider) {}

  async run(input: string): Promise<ExtractionResult> {
    const first = await this.provider.extract({ input });
    try {
      return this.build(first, 1, first.usage);
    } catch (error) {
      if (!(error instanceof ExtractionError) || !CORRECTABLE_CODES.has(error.code)) {
        attachFailure(error, { attempts: 1, usage: first.usage });
        throw error;
      }

      const correction: ExtractionRequest = {
        input,
        correction: { previousOutput: first.rawText, issue: error.message },
      };
      let usage = first.usage;
      try {
        const second = await this.provider.extract(correction);
        usage = addUsage(usage, second.usage);
        return this.build(second, 2, usage);
      } catch (secondError) {
        attachFailure(secondError, { attempts: 2, usage });
        throw secondError;
      }
    }
  }

  private build(
    response: ExtractionResponse,
    attempts: number,
    usage: TokenUsage,
  ): ExtractionResult {
    if (response.issue === 'model_refusal') {
      throw new ExtractionError('Model refused to extract the invoice', response.issue);
    }
    if (response.issue === 'incomplete_response') {
      throw new ExtractionError('Model returned an incomplete response', response.issue);
    }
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
}
