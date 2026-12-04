import { ExtractionPipeline, type ExtractionFailureDetails } from '../ai/extraction-pipeline';
import { PROMPT_VERSION } from '../ai/prompts/extraction';
import type { AiProvider, TokenUsage } from '../ai/provider/provider';
import { evaluateInvoice } from '../invoices/domain/business';
import type { InvoiceOutcome } from '../invoices/domain/contract';
import { AppError } from '../invoices/domain/errors';
import { type DatasetSample, type GroundTruth, DEFAULT_DATASET_DIR } from './dataset.loader';
import {
  compareInvoice,
  emptyFields,
  fieldAccuracies,
  type ComparedField,
  type FieldAccuracy,
} from './metrics';
import { estimateCost, resolvePrice, type ModelPrice } from './pricing';

export interface SampleResult {
  file: string;
  status: InvoiceOutcome;
  expectedStatus: GroundTruth['status'];
  fields: Record<ComparedField, boolean>;
  rejectionCauseCorrect: boolean;
  attempts: number;
  usage: TokenUsage;
  costUsd: number | null;
  error: { code: string; message: string } | null;
}

export interface EvaluationReport {
  provider: string;
  model: string;
  promptVersion: string;
  dataset: string;
  generatedAt: string;
  samples: SampleResult[];
  fieldAccuracy: FieldAccuracy[];
  rejectionAccuracy: { correct: number; total: number; accuracy: number };
  totals: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsd: number | null;
    pricingApproximate: boolean;
  };
}

const ZERO_USAGE: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

/** Runs the production extraction pipeline over the dataset and scores it against ground truth. */
export class EvaluationRunner {
  private readonly pipeline: ExtractionPipeline;
  private readonly price: ModelPrice | null;

  constructor(private readonly provider: AiProvider) {
    this.pipeline = new ExtractionPipeline(provider);
    this.price = resolvePrice(provider.model);
  }

  async run(samples: DatasetSample[], dataset = DEFAULT_DATASET_DIR): Promise<EvaluationReport> {
    const results: SampleResult[] = [];
    for (const sample of samples) {
      results.push(await this.evaluateSample(sample));
    }

    const fieldAccuracy = fieldAccuracies(results);
    const rejected = results.filter((r) => r.expectedStatus === 'rejected');
    const rejectionCorrect = rejected.filter((r) => r.rejectionCauseCorrect).length;

    const totals = results.reduce(
      (acc, r) => ({
        promptTokens: acc.promptTokens + r.usage.promptTokens,
        completionTokens: acc.completionTokens + r.usage.completionTokens,
        totalTokens: acc.totalTokens + r.usage.totalTokens,
      }),
      { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    );
    const costs = results.map((r) => r.costUsd);
    const costUsd =
      this.price == null || costs.some((c) => c == null)
        ? null
        : costs.reduce<number>((sum, c) => sum + (c ?? 0), 0);

    return {
      provider: this.provider.name,
      model: this.provider.model,
      promptVersion: PROMPT_VERSION,
      dataset,
      generatedAt: new Date().toISOString(),
      samples: results,
      fieldAccuracy,
      rejectionAccuracy: {
        correct: rejectionCorrect,
        total: rejected.length,
        accuracy: rejected.length === 0 ? 1 : rejectionCorrect / rejected.length,
      },
      totals: {
        ...totals,
        costUsd,
        pricingApproximate: this.price?.approximate ?? true,
      },
    };
  }

  private async evaluateSample(sample: DatasetSample): Promise<SampleResult> {
    try {
      const extraction = await this.pipeline.run(sample.text);
      const decision = evaluateInvoice(extraction.raw, extraction.normalized);
      const comparison = compareInvoice(
        { normalized: extraction.normalized, decision },
        sample.expected,
      );
      return {
        file: sample.file,
        status: decision.status,
        expectedStatus: sample.expected.status,
        fields: comparison.fields,
        rejectionCauseCorrect: comparison.rejectionCauseCorrect,
        attempts: extraction.attempts,
        usage: extraction.usage,
        costUsd: estimateCost(extraction.usage, this.price),
        error: null,
      };
    } catch (error) {
      const details = error as ExtractionFailureDetails;
      return {
        file: sample.file,
        status: 'failed',
        expectedStatus: sample.expected.status,
        fields: emptyFields(),
        rejectionCauseCorrect: false,
        attempts: details.attempts ?? 1,
        usage: details.usage ?? ZERO_USAGE,
        costUsd: estimateCost(details.usage ?? ZERO_USAGE, this.price),
        error: {
          code: error instanceof AppError ? error.code : 'unknown_error',
          message: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }
}
