"use server";

import { asc, eq, sql } from "drizzle-orm";
import { sessionEmail } from "../auth/session-email";
import { MAX_CART_LINES, parseCartLines, type CartLine } from "../cart/cart-lines";
import { parseSlugs } from "../catalog/keys";
import { getDb } from "../db/client";
import { accountSnapshots, wishlistItems } from "../db/schema";
import { claimRateLimit } from "../rate-limit";

/** What follows a customer from one browser to another. */
export interface AccountState {
  readonly cart: readonly CartLine[];
  readonly wishlist: readonly string[];
  readonly recentlyViewed: readonly string[];
}

const MAX_FAVOURITES = 100;
const MAX_HISTORY = 12;
/** Saves per account and hour: a debounced save per change stays far below this. */
const MAX_SAVES_PER_HOUR = 300;

function cartFrom(raw: unknown): readonly CartLine[] {
  return Array.isArray(raw) && raw.length <= MAX_CART_LINES ? parseCartLines(raw) : [];
}

function field(raw: unknown, name: string): unknown {
  return typeof raw === "object" && raw !== null && name in raw ? Reflect.get(raw, name) : undefined;
}

/** The signed-in customer's saved cart, favourites and history; null for visitors. */
export async function loadAccountStateAction(): Promise<AccountState | null> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email || !db) return null;
  const [[snapshot], favourites] = await Promise.all([
    db.select().from(accountSnapshots).where(eq(accountSnapshots.accountEmail, email)),
    db
      .select({ slug: wishlistItems.productSlug })
      .from(wishlistItems)
      .where(eq(wishlistItems.accountEmail, email))
      .orderBy(asc(wishlistItems.createdAt)),
  ]);
  return {
    cart: cartFrom(snapshot?.cart),
    wishlist: parseSlugs(favourites.map((row) => row.slug), MAX_FAVOURITES),
    recentlyViewed: parseSlugs(snapshot?.recentlyViewed, MAX_HISTORY),
  };
}

/**
 * Saves the browser's cart, favourites and history to the signed-in account (replaces
 * what was saved). Public endpoint: the account comes from the session, contents are
 * checked and bounded, saves are rate-limited.
 */
export async function saveAccountStateAction(raw: unknown): Promise<void> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email || !db) return;
  const cart = cartFrom(field(raw, "cart"));
  const wishlist = parseSlugs(field(raw, "wishlist"), MAX_FAVOURITES);
  const recentlyViewed = parseSlugs(field(raw, "recentlyViewed"), MAX_HISTORY);
  if (!(await claimRateLimit(db, `account-state:${email}`, MAX_SAVES_PER_HOUR))) return;

  const snapshot = { cart: [...cart], recentlyViewed: [...recentlyViewed], updatedAt: sql`now()` };
  await db.transaction(async (tx) => {
    await tx
      .insert(accountSnapshots)
      .values({ accountEmail: email, ...snapshot })
      .onConflictDoUpdate({ target: accountSnapshots.accountEmail, set: snapshot });
    await tx.delete(wishlistItems).where(eq(wishlistItems.accountEmail, email));
    if (wishlist.length > 0) {
      await tx
        .insert(wishlistItems)
        .values(wishlist.map((productSlug) => ({ accountEmail: email, productSlug })))
        .onConflictDoNothing();
    }
  });
}
