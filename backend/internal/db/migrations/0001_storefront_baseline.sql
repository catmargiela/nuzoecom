CREATE TYPE "public"."order_status" AS ENUM('paid', 'processing', 'shipped', 'delivered', 'return_requested', 'returned', 'refunded', 'cancelled');
CREATE TYPE "public"."support_status" AS ENUM('open', 'answered', 'closed');
CREATE TABLE "addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_email" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"phone" text NOT NULL,
	"line1" text NOT NULL,
	"line2" text,
	"postal_code" text NOT NULL,
	"city" text NOT NULL,
	"country" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "customers" (
	"email" text PRIMARY KEY NOT NULL,
	"notifications_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "failed_checkouts" (
	"stripe_session_id" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "order_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"status" "order_status" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_slug" text NOT NULL,
	"color_id" text NOT NULL,
	"name" text NOT NULL,
	"unit_cents" integer NOT NULL,
	"quantity" integer NOT NULL,
	CONSTRAINT "order_items_quantity_check" CHECK ("order_items"."quantity" > 0),
	CONSTRAINT "order_items_unit_check" CHECK ("order_items"."unit_cents" >= 0)
);

CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"stripe_session_id" text NOT NULL,
	"stripe_payment_intent_id" text,
	"account_email" text,
	"email" text NOT NULL,
	"customer_name" text NOT NULL,
	"phone" text,
	"shipping_line1" text NOT NULL,
	"shipping_line2" text,
	"shipping_postal_code" text NOT NULL,
	"shipping_city" text NOT NULL,
	"shipping_country" text NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"shipping_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"status" "order_status" DEFAULT 'paid' NOT NULL,
	"carrier" text,
	"tracking_number" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_number_unique" UNIQUE("number"),
	CONSTRAINT "orders_stripe_session_id_unique" UNIQUE("stripe_session_id"),
	CONSTRAINT "orders_amounts_check" CHECK ("orders"."subtotal_cents" >= 0 AND "orders"."shipping_cents" >= 0 AND "orders"."total_cents" >= 0)
);

CREATE TABLE "support_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_email" text NOT NULL,
	"order_number" integer,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"status" "support_status" DEFAULT 'open' NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "addresses_account_email_idx" ON "addresses" USING btree ("account_email");
CREATE INDEX "order_events_order_id_idx" ON "order_events" USING btree ("order_id","created_at");
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");
CREATE INDEX "orders_account_email_idx" ON "orders" USING btree ("account_email","created_at");
CREATE INDEX "support_requests_account_email_idx" ON "support_requests" USING btree ("account_email","created_at");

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

CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL,
	"count" integer DEFAULT 1 NOT NULL
);

CREATE TABLE "wishlist_items" (
	"account_email" text NOT NULL,
	"product_slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_items_account_email_product_slug_pk" PRIMARY KEY("account_email","product_slug")
);

ALTER TABLE "orders" ADD COLUMN "admin_note" text;

CREATE TYPE "public"."loyalty_reason" AS ENUM('order', 'order_reversed', 'reward_used', 'reward_refunded', 'review');
CREATE TABLE "loyalty_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"account_email" text NOT NULL,
	"points" integer NOT NULL,
	"reason" "loyalty_reason" NOT NULL,
	"order_id" uuid,
	"review_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loyalty_entries_points_check" CHECK ("loyalty_entries"."points" <> 0)
);

CREATE TABLE "product_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_slug" text NOT NULL,
	"account_email" text NOT NULL,
	"author_name" text NOT NULL,
	"rating" integer NOT NULL,
	"body" text NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_reviews_rating_check" CHECK ("product_reviews"."rating" BETWEEN 1 AND 5)
);

ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_review_id_product_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."product_reviews"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "loyalty_entries_account_idx" ON "loyalty_entries" USING btree ("account_email","created_at");
CREATE UNIQUE INDEX "loyalty_entries_order_reason_uq" ON "loyalty_entries" USING btree ("order_id","reason");
CREATE UNIQUE INDEX "loyalty_entries_review_uq" ON "loyalty_entries" USING btree ("review_id");
CREATE UNIQUE INDEX "product_reviews_account_product_uq" ON "product_reviews" USING btree ("account_email","product_slug");
CREATE INDEX "product_reviews_product_idx" ON "product_reviews" USING btree ("product_slug","created_at");

ALTER TABLE "loyalty_entries" ADD COLUMN "checkout_ref" uuid;
ALTER TABLE "loyalty_entries" ADD COLUMN "expires_at" timestamp with time zone;
CREATE UNIQUE INDEX "loyalty_entries_checkout_ref_uq" ON "loyalty_entries" USING btree ("checkout_ref");

ALTER TABLE "customers" ADD COLUMN "admin_notifications_seen_at" timestamp with time zone;

CREATE TYPE "public"."email_kind" AS ENUM('admin_new_order', 'order_confirmation', 'order_status');
CREATE TYPE "public"."email_status" AS ENUM('pending', 'sending', 'sent', 'failed');
CREATE TABLE "emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "email_kind" NOT NULL,
	"order_id" uuid,
	"to_address" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"status" "email_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"claimed_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "emails" ADD CONSTRAINT "emails_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "emails_status_idx" ON "emails" USING btree ("status","created_at");
CREATE INDEX "emails_created_idx" ON "emails" USING btree ("created_at");
CREATE UNIQUE INDEX "emails_order_kind_uq" ON "emails" USING btree ("order_id","kind") WHERE "emails"."kind" <> 'order_status';

CREATE TABLE "account_snapshots" (
	"account_email" text PRIMARY KEY NOT NULL,
	"cart" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recently_viewed" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);


CREATE TYPE "public"."auth_token_purpose" AS ENUM('verify_email', 'reset_password');
CREATE TYPE "public"."gender" AS ENUM('female', 'male', 'other', 'unspecified');
CREATE TABLE "auth_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"purpose" "auth_token_purpose" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "password_credentials" (
	"email" text PRIMARY KEY NOT NULL,
	"password_hash" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "customers" ADD COLUMN "first_name" text;
ALTER TABLE "customers" ADD COLUMN "last_name" text;
ALTER TABLE "customers" ADD COLUMN "birth_date" date;
ALTER TABLE "customers" ADD COLUMN "gender" "gender";
ALTER TABLE "customers" ADD COLUMN "profile_completed_at" timestamp with time zone;
CREATE INDEX "auth_tokens_email_idx" ON "auth_tokens" USING btree ("email","purpose");

