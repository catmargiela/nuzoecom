import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "../db/client";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Takes the units of a new order off the stock of its variants and logs each movement, in
 * the order's own transaction. Variants whose stock is not tracked are left alone. Stock may
 * go below zero (two payments at the same moment, or sales allowed without stock): the back
 * office then shows how many are owed. A return or cancellation gives back exactly the
 * units marked here (backend/internal/orders/status.go).
 */
export async function takeStock(tx: Transaction, orderId: string, orderNumber: number): Promise<void> {
  // Always locked in the same order, so that two sales at once cannot block each other.
  await tx.execute(sql`
    SELECT id FROM product_variants
    WHERE id IN (SELECT variant_id FROM order_items WHERE order_id = ${orderId}) ORDER BY id FOR UPDATE`);
  await tx.execute(sql`
    WITH taken AS (
      UPDATE product_variants v SET stock = v.stock - sold.units, updated_at = now()
      FROM (SELECT variant_id, sum(quantity)::int AS units FROM order_items WHERE order_id = ${orderId} GROUP BY variant_id) sold
      WHERE v.id = sold.variant_id AND v.track_inventory
      RETURNING v.id, v.product_id, v.option_values, v.stock, sold.units
    ), marked AS (
      UPDATE order_items SET stock_taken = true WHERE order_id = ${orderId} AND variant_id IN (SELECT id FROM taken)
    )
    INSERT INTO inventory_adjustments (variant_id, product_title, variant_title, delta, stock_after, reason, note, staff_email)
    SELECT t.id, p.title, array_to_string(t.option_values, ' / '), -t.units, t.stock, 'order_sold', ${`Commande #${orderNumber}`}, 'boutique'
    FROM taken t JOIN products p ON p.id = t.product_id`);
}
