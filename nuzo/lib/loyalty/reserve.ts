import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { COUNTED_ENTRY } from "./active";
import { FREE_SHIPPING_POINTS } from "./rules";

/** A little longer than the payment page (35 min, lib/checkout/session-params.ts). */
const RESERVATION_MINUTES = 36;

/**
 * Takes the free-shipping points off the balance as soon as the payment page opens, so
 * several pages opened at once cannot spend the same points. The per-account advisory
 * lock (held until the transaction commits) makes the balance check and the insert one step.
 * Returns the reservation id to stamp on the session, or null if the balance is too low.
 * Unpaid, the reservation simply stops counting when it expires.
 */
export async function reserveFreeShipping(db: Database, email: string): Promise<string | null> {
  const ref = randomUUID();
  const inserted = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`loyalty:${email}`}))`);
    return tx.execute(sql`
      INSERT INTO loyalty_entries (account_email, points, reason, checkout_ref, expires_at)
      SELECT ${email}, ${-FREE_SHIPPING_POINTS}, 'reward_used'::loyalty_reason, ${ref}::uuid,
             now() + make_interval(mins => ${RESERVATION_MINUTES})
      WHERE (
        SELECT coalesce(sum(points), 0) FROM loyalty_entries
        WHERE account_email = ${email} AND ${COUNTED_ENTRY}
      ) >= ${FREE_SHIPPING_POINTS}
      RETURNING id
    `);
  });
  return inserted.rows.length > 0 ? ref : null;
}

/** Gives the points back at once when the payment page could not be created. */
export async function releaseReservation(db: Database, ref: string): Promise<void> {
  await db.execute(sql`DELETE FROM loyalty_entries WHERE checkout_ref = ${ref}::uuid AND order_id IS NULL`);
}
