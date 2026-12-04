DROP INDEX "invoices_processing_identity_uq";--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "rejection_cause" text;--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_processing_identity_uq" ON "invoices" USING btree ("input_hash","model","prompt_version") WHERE "invoices"."status" <> 'failed';