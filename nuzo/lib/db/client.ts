import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

const MAX_CONNECTIONS = 10;
const CONNECT_TIMEOUT_MS = 5_000;

let db: Database | null = null;

/**
 * Lazily connects to Postgres, through one pool per server process. Returns null when
 * DATABASE_URL is missing, so pages keep building and callers can answer "unavailable".
 */
export function getDb(): Database | null {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const pool = new Pool({ connectionString: url, max: MAX_CONNECTIONS, connectionTimeoutMillis: CONNECT_TIMEOUT_MS });
  // An idle connection cut by a database restart is replaced; unhandled, it would stop the server.
  pool.on("error", (error) => console.error("[db] Idle connection lost:", error.name));
  db = drizzle(pool, { schema });
  return db;
}
