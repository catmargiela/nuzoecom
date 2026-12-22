CREATE TABLE "account_snapshots" (
	"account_email" text PRIMARY KEY NOT NULL,
	"cart" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recently_viewed" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
