CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL,
	"count" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wishlist_items" (
	"account_email" text NOT NULL,
	"product_slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_items_account_email_product_slug_pk" PRIMARY KEY("account_email","product_slug")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "admin_note" text;