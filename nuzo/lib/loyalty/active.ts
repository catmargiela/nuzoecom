import { sql } from "drizzle-orm";

/**
 * Rows that count in a balance: everything except a reward reservation whose payment
 * page has expired without an order claiming it. Raw SQL on `loyalty_entries`.
 */
export const COUNTED_ENTRY = sql`NOT (loyalty_entries.order_id IS NULL AND loyalty_entries.expires_at IS NOT NULL AND loyalty_entries.expires_at <= now())`;
