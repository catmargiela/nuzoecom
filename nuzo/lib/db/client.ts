import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let db: Database | null = null;

/**
 * Lazily connects to Postgres (Neon, over HTTP). Returns null when DATABASE_URL
 * is missing, so pages keep building and callers can answer "unavailable".
 */
export function getDb(): Database | null {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  db = drizzle(neon(url), { schema });
  return db;
}
