import { defineConfig } from "drizzle-kit";

/** `bun run db:generate` writes SQL migrations; `bun run db:migrate` applies them to DATABASE_URL. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
