"use server";

import { eq } from "drizzle-orm";
import { sessionEmail } from "../auth/session-email";
import { getProduct } from "../catalog/queries";
import { getDb } from "../db/client";
import { wishlistItems } from "../db/schema";
import { claimRateLimit } from "../rate-limit";

const MAX_FAVOURITES = 100;
/** Syncs per account and hour: one per click is far below this. */
const MAX_SYNCS_PER_HOUR = 120;

/**
 * Mirrors the browser's favourites for a signed-in customer (replaces the saved list).
 * Public endpoint: the account comes from the session, slugs must exist in the catalog.
 */
export async function syncWishlistAction(rawSlugs: unknown): Promise<void> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email || !db || !Array.isArray(rawSlugs)) return;
  const slugs = [
    ...new Set(rawSlugs.filter((value: unknown): value is string => typeof value === "string" && !!getProduct(value))),
  ].slice(0, MAX_FAVOURITES);
  if (!(await claimRateLimit(db, `wishlist:${email}`, MAX_SYNCS_PER_HOUR))) return;

  const clear = db.delete(wishlistItems).where(eq(wishlistItems.accountEmail, email));
  if (slugs.length === 0) {
    await clear;
    return;
  }
  await db.batch([clear, db.insert(wishlistItems)
      .values(slugs.map((productSlug) => ({ accountEmail: email, productSlug })))
      // Two tabs syncing at once must not fail on the primary key.
      .onConflictDoNothing(),
  ]);
}
