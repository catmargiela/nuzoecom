CREATE TABLE "product_settings" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text,
	"tagline" text,
	"description" text,
	"highlights" text[],
	"price_cents" integer,
	"compare_at_cents" integer,
	"stock" integer,
	"hidden" boolean DEFAULT false NOT NULL,
	"is_new" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_settings_values_check" CHECK (("product_settings"."price_cents" IS NULL OR "product_settings"."price_cents" > 0) AND ("product_settings"."compare_at_cents" IS NULL OR "product_settings"."compare_at_cents" > 0) AND ("product_settings"."stock" IS NULL OR "product_settings"."stock" >= 0))
);
--> statement-breakpoint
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