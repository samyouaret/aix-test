import { Inject, Injectable } from '@nestjs/common';
import { ExtractionPipeline } from '../ai/extraction-pipeline';
import { PROMPT_VERSION } from '../ai/prompts/extraction';
import { AI_PROVIDER, type AiProvider } from '../ai/provider/provider';
import { evaluateInvoice } from '../domain/business';
import type { InvoiceResult } from '../domain/contract';
import { AppError, RequestError } from '../domain/errors';
import { InvoiceRepository, type ProcessingIdentity } from './db/repository';
import { sha256Hex } from './hash';
import { toInvoiceResult } from './invoice.mapper';

export interface ProcessInvoiceResponse {
  /** True when an existing completed result was returned instead of processing again. */
  idempotent: boolean;
  invoice: InvoiceResult;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class InvoicesService {
  private readonly pipeline: ExtractionPipeline;

  constructor(
    private readonly repository: InvoiceRepository,
    @Inject(AI_PROVIDER) private readonly provider: AiProvider,
  ) {
    this.pipeline = new ExtractionPipeline(this.provider);
  }

  async process(text: string): Promise<ProcessInvoiceResponse> {
    const inputHash = sha256Hex(text);
    const identity: ProcessingIdentity = {
      inputHash,
      model: this.provider.model,
      promptVersion: PROMPT_VERSION,
    };

    // Idempotency: reuse a completed result for the same processing identity.
    const existing = await this.repository.findCompleted(identity);
    if (existing) {
      return { idempotent: true, invoice: toInvoiceResult(existing) };
    }

    try {
      const extraction = await this.pipeline.run(text);
      const decision = evaluateInvoice(extraction.raw, extraction.normalized);
      const stored = await this.repository.insertCompleted(identity, extraction, decision, text);
      return { idempotent: !stored.created, invoice: toInvoiceResult(stored) };
    } catch (error) {
      // Record provider/extraction failures for observability, then surface them.
      if (
        error instanceof AppError &&
        (error.category === 'provider' || error.category === 'extraction')
      ) {
        await this.repository.insertFailure(identity, error, text);
      }
      throw error;
    }
  }

  async getById(id: string): Promise<InvoiceResult> {
    if (!UUID_PATTERN.test(id)) {
      throw new RequestError('Invoice not found', 'not_found', 404);
    }
    const stored = await this.repository.findById(id);
    if (!stored) {
      throw new RequestError('Invoice not found', 'not_found', 404);
    }
    return toInvoiceResult(stored);
  }
}
