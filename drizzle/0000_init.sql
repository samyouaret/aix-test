CREATE TYPE "public"."invoice_status" AS ENUM('accepted', 'rejected', 'failed');--> statement-breakpoint
CREATE TABLE "invoice_line_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"description" text,
	"quantity" numeric(18, 4),
	"unit_price" numeric(18, 4),
	"amount" numeric(18, 2)
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"input_hash" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"status" "invoice_status" NOT NULL,
	"rejection_reason" text,
	"failure_code" text,
	"failure_message" text,
	"supplier_name" text,
	"invoice_number" text,
	"invoice_date" date,
	"currency" text,
	"total" numeric(18, 2),
	"tax_amount" numeric(18, 2),
	"raw_input" text NOT NULL,
	"extraction" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_line_items_invoice_position_uq" ON "invoice_line_items" USING btree ("invoice_id","position");--> statement-breakpoint
CREATE INDEX "invoice_line_items_invoice_id_idx" ON "invoice_line_items" USING btree ("invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_processing_identity_uq" ON "invoices" USING btree ("input_hash","model","prompt_version");--> statement-breakpoint
CREATE INDEX "invoices_input_hash_idx" ON "invoices" USING btree ("input_hash");--> statement-breakpoint
CREATE INDEX "invoices_status_idx" ON "invoices" USING btree ("status");