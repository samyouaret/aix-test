import { sql } from 'drizzle-orm';
import {
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Processing identity.
 *
 * The same document may be re-processed after a model or prompt change, so the idempotency
 * key is (input_hash, model, prompt_version), not the input hash alone. The unique index on
 * these three columns is what makes concurrent duplicate submissions safe — correctness does
 * not rely on an application-level "check then insert".
 *
 * The unique index is PARTIAL (status <> 'failed'): only completed business outcomes
 * (accepted/rejected) are reused. Technical failures are recorded for observability but do
 * not block a later retry of the same input — the same document can be reprocessed.
 */
export const invoiceStatusEnum = pgEnum('invoice_status', ['accepted', 'rejected', 'failed']);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // Processing identity / idempotency
    inputHash: text('input_hash').notNull(),
    model: text('model').notNull(),
    promptVersion: text('prompt_version').notNull(),

    // Outcome
    status: invoiceStatusEnum('status').notNull(),
    rejectionReason: text('rejection_reason'),
    rejectionCause: text('rejection_cause'),
    failureCode: text('failure_code'),
    failureMessage: text('failure_message'),

    // Extracted (normalized) fields. Nullable because extraction may legitimately miss them.
    supplierName: text('supplier_name'),
    invoiceNumber: text('invoice_number'),
    invoiceDate: date('invoice_date', { mode: 'string' }),
    currency: text('currency'),
    total: numeric('total', { precision: 18, scale: 2 }),
    taxAmount: numeric('tax_amount', { precision: 18, scale: 2 }),

    // Traceability
    rawInput: text('raw_input').notNull(),
    extraction: jsonb('extraction'),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('invoices_processing_identity_uq')
      .on(t.inputHash, t.model, t.promptVersion)
      .where(sql`${t.status} <> 'failed'`),
    index('invoices_input_hash_idx').on(t.inputHash),
    index('invoices_status_idx').on(t.status),
  ],
);

export const invoiceLineItems = pgTable(
  'invoice_line_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    /** 0-based position, preserving document order. */
    position: integer('position').notNull(),
    description: text('description'),
    quantity: numeric('quantity', { precision: 18, scale: 4 }),
    unitPrice: numeric('unit_price', { precision: 18, scale: 4 }),
    amount: numeric('amount', { precision: 18, scale: 2 }),
  },
  (t) => [
    uniqueIndex('invoice_line_items_invoice_position_uq').on(t.invoiceId, t.position),
    index('invoice_line_items_invoice_id_idx').on(t.invoiceId),
  ],
);

export type InvoiceRow = typeof invoices.$inferSelect;
export type NewInvoiceRow = typeof invoices.$inferInsert;
export type LineItemRow = typeof invoiceLineItems.$inferSelect;
export type NewLineItemRow = typeof invoiceLineItems.$inferInsert;
