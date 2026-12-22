"use server";

import { asc, eq, sql } from "drizzle-orm";
import { sessionEmail } from "../auth/session-email";
import { parseCartLines, type CartLine } from "../cart/cart-lines";
import { getProduct } from "../catalog/queries";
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
/** More raw lines than any real cart holds (4 products × 5 colours). */
const MAX_RAW_LINES = 30;
/** Saves per account and hour: a debounced save per change stays far below this. */
const MAX_SAVES_PER_HOUR = 300;

/** Slugs that exist in the catalog, without duplicates, in order. */
function productSlugs(raw: unknown, max: number): readonly string[] {
  if (!Array.isArray(raw)) return [];
  const slugs = raw.filter((value: unknown): value is string => typeof value === "string" && !!getProduct(value));
  return [...new Set(slugs)].slice(0, max);
}

function cartFrom(raw: unknown): readonly CartLine[] {
  return Array.isArray(raw) && raw.length <= MAX_RAW_LINES ? parseCartLines(raw) : [];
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
    wishlist: productSlugs(favourites.map((row) => row.slug), MAX_FAVOURITES),
    recentlyViewed: productSlugs(snapshot?.recentlyViewed, MAX_HISTORY),
  };
}

/**
 * Saves the browser's cart, favourites and history to the signed-in account (replaces
 * what was saved). Public endpoint: the account comes from the session, contents are
 * checked against the catalog, saves are rate-limited.
 */
export async function saveAccountStateAction(raw: unknown): Promise<void> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email || !db) return;
  const cart = cartFrom(field(raw, "cart"));
  const wishlist = productSlugs(field(raw, "wishlist"), MAX_FAVOURITES);
  const recentlyViewed = productSlugs(field(raw, "recentlyViewed"), MAX_HISTORY);
  if (!(await claimRateLimit(db, `account-state:${email}`, MAX_SAVES_PER_HOUR))) return;

  const snapshot = { cart: [...cart], recentlyViewed: [...recentlyViewed], updatedAt: sql`now()` };
  await db.batch([
    db
      .insert(accountSnapshots)
      .values({ accountEmail: email, ...snapshot })
      .onConflictDoUpdate({ target: accountSnapshots.accountEmail, set: snapshot }),
    db.delete(wishlistItems).where(eq(wishlistItems.accountEmail, email)),
    ...(wishlist.length > 0
      ? [
          db
            .insert(wishlistItems)
            .values(wishlist.map((productSlug) => ({ accountEmail: email, productSlug })))
            .onConflictDoNothing(),
        ]
      : []),
  ]);
}
