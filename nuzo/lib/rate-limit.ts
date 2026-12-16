import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "./db/client";

/**
 * Counts one use of `key` and says whether it is still under `max` per hour.
 * One upsert on a single row: concurrent requests wait on the row lock and Postgres
 * re-checks the condition on the latest value, so parallel calls cannot slip past.
 */
export async function claimRateLimit(db: Database, key: string, max: number): Promise<boolean> {
  const result = await db.execute(sql`
    INSERT INTO rate_limits (key, window_start, count) VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - interval '1 hour' THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - interval '1 hour' THEN now() ELSE rate_limits.window_start END
    WHERE rate_limits.window_start < now() - interval '1 hour' OR rate_limits.count < ${max}
    RETURNING 1
  `);
  return result.rows.length > 0;
}
