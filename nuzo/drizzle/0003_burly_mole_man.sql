ALTER TABLE "loyalty_entries" ADD COLUMN "checkout_ref" uuid;--> statement-breakpoint
ALTER TABLE "loyalty_entries" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "loyalty_entries_checkout_ref_uq" ON "loyalty_entries" USING btree ("checkout_ref");