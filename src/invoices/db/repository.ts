import { Injectable } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { ExtractionResult } from '../../ai/extraction-pipeline';
import type { BusinessDecision } from '../domain/contract';
import { PersistenceError } from '../domain/errors';
import { DatabaseService } from './database.service';
import { invoiceLineItems, invoices, type InvoiceRow, type LineItemRow } from './schema';

/** The processing identity: an input fingerprint plus the model/prompt that produced a result. */
export interface ProcessingIdentity {
  inputHash: string;
  model: string;
  promptVersion: string;
}

export interface StoredInvoice {
  invoice: InvoiceRow;
  lineItems: LineItemRow[];
}

@Injectable()
export class InvoiceRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Reuse an existing *completed* result for this exact processing identity. */
  async findCompleted(identity: ProcessingIdentity): Promise<StoredInvoice | null> {
    try {
      const [invoice] = await this.database.db
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.inputHash, identity.inputHash),
            eq(invoices.model, identity.model),
            eq(invoices.promptVersion, identity.promptVersion),
            inArray(invoices.status, ['accepted', 'rejected']),
          ),
        )
        .limit(1);

      if (!invoice) return null;
      return { invoice, lineItems: await this.loadLines(invoice.id) };
    } catch (error) {
      throw persistenceError('Failed to retrieve completed invoice', error);
    }
  }

  /** Persist a completed outcome and its line items atomically. */
  async insertCompleted(
    identity: ProcessingIdentity,
    extraction: ExtractionResult,
    decision: BusinessDecision,
    rawInput: string,
  ): Promise<StoredInvoice> {
    try {
      return await this.database.db.transaction(async (tx) => {
        const [invoice] = await tx
          .insert(invoices)
          .values({
            inputHash: identity.inputHash,
            model: identity.model,
            promptVersion: identity.promptVersion,
            status: decision.status,
            rejectionReason: decision.rejectionReason,
            rejectionCause: decision.cause,
            supplierName: extraction.normalized.supplierName,
            invoiceNumber: extraction.normalized.invoiceNumber,
            invoiceDate: extraction.normalized.invoiceDate,
            currency: extraction.normalized.currency,
            total: extraction.normalized.total,
            taxAmount: extraction.normalized.taxAmount,
            rawInput,
            extraction: { raw: extraction.raw, normalized: extraction.normalized },
          })
          .returning();

        if (extraction.normalized.lineItems.length > 0) {
          await tx.insert(invoiceLineItems).values(
            extraction.normalized.lineItems.map((item, index) => ({
              invoiceId: invoice.id,
              position: index,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              amount: item.amount,
            })),
          );
        }

        const lineItems = await tx
          .select()
          .from(invoiceLineItems)
          .where(eq(invoiceLineItems.invoiceId, invoice.id))
          .orderBy(asc(invoiceLineItems.position));

        return { invoice, lineItems };
      });
    } catch (error) {
      throw persistenceError('Failed to persist invoice', error);
    }
  }

  /**
   * Record a technical failure. Best-effort: this must never mask the original error. The
   * identity index is partial (status <> 'failed'), so failures do not block reprocessing.
   */
  async insertFailure(
    identity: ProcessingIdentity,
    failure: { code: string; message: string },
    rawInput: string,
  ): Promise<void> {
    try {
      await this.database.db.insert(invoices).values({
        inputHash: identity.inputHash,
        model: identity.model,
        promptVersion: identity.promptVersion,
        status: 'failed',
        failureCode: failure.code,
        failureMessage: failure.message,
        rawInput,
      });
    } catch {
      // Ignore: observability of the failure must not turn into a second failure.
    }
  }

  async findById(id: string): Promise<StoredInvoice | null> {
    try {
      const [invoice] = await this.database.db
        .select()
        .from(invoices)
        .where(eq(invoices.id, id))
        .limit(1);

      if (!invoice) return null;
      return { invoice, lineItems: await this.loadLines(invoice.id) };
    } catch (error) {
      throw persistenceError('Failed to retrieve invoice', error);
    }
  }

  private loadLines(invoiceId: string): Promise<LineItemRow[]> {
    return this.database.db
      .select()
      .from(invoiceLineItems)
      .where(eq(invoiceLineItems.invoiceId, invoiceId))
      .orderBy(asc(invoiceLineItems.position));
  }
}

function persistenceError(message: string, cause: unknown): PersistenceError {
  return new PersistenceError(message, 'persistence_error', 500, { cause });
}
