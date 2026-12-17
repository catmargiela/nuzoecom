import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "../db/client";
import type { OrderStatus } from "../db/schema";

export interface StatusChange {
  readonly id: string;
  readonly from: OrderStatus;
  readonly to: OrderStatus;
  readonly note: string | null;
  readonly carrier: string | null;
  readonly tracking: string | null;
}

/** The goods are back on the shelf: cancelled before shipping, or a return received. */
const RESTOCKING: readonly OrderStatus[] = ["cancelled", "returned"];

/**
 * Moves an order and logs the event in one statement, with what follows from it:
 * units go back to tracked stock and the points earned are taken back when the order
 * is cancelled or returned; a free-shipping reward is given back when it is cancelled.
 * Each status is reached at most once (see transitions.ts) and the loyalty indexes are
 * unique, so nothing is applied twice. Returns false when the order had already moved.
 */
export async function applyStatusChange(db: Database, change: StatusChange): Promise<boolean> {
  const { id, from, to, note, carrier, tracking } = change;
  const restocks = RESTOCKING.includes(to);
  const result = await db.execute(sql`
    WITH moved AS (
      UPDATE orders
      SET status = ${to}::order_status,
          carrier = COALESCE(${carrier}, carrier),
          tracking_number = COALESCE(${tracking}, tracking_number),
          updated_at = now()
      WHERE id = ${id} AND status = ${from}::order_status
      RETURNING id
    ),
    sold AS (
      SELECT oi.product_slug, sum(oi.quantity)::int AS units
      FROM order_items oi JOIN moved ON oi.order_id = moved.id
      WHERE ${restocks}::boolean
      GROUP BY oi.product_slug
    ),
    restocked AS (
      UPDATE product_settings ps SET stock = ps.stock + sold.units, updated_at = now()
      FROM sold WHERE ps.slug = sold.product_slug AND ps.stock IS NOT NULL
      RETURNING ps.slug
    ),
    reversed AS (
      INSERT INTO loyalty_entries (account_email, points, reason, order_id)
      SELECT le.account_email, -le.points,
             CASE le.reason WHEN 'order' THEN 'order_reversed' ELSE 'reward_refunded' END::loyalty_reason,
             le.order_id
      FROM loyalty_entries le JOIN moved ON le.order_id = moved.id
      WHERE (${restocks}::boolean AND le.reason = 'order')
         OR (${to === "cancelled"}::boolean AND le.reason = 'reward_used')
      ON CONFLICT DO NOTHING
      RETURNING id
    )
    INSERT INTO order_events (order_id, status, note)
    SELECT id, ${to}::order_status, ${note} FROM moved
    RETURNING id
  `);
  return result.rows.length > 0;
}

/** Whether moving to `to` puts units back in stock (the catalog cache must then refresh). */
export function changesStock(to: OrderStatus): boolean {
  return RESTOCKING.includes(to);
}
