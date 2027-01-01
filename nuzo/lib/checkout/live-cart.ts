import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { lookupIn } from "../catalog/availability";
import { FALLBACK_CATALOG } from "../catalog/fallback";
import { readCatalog } from "../catalog/read";
import { parseCartLines, summarizeCart, type CartItem, type CartSummary } from "../cart/cart-lines";
import { catalogVariants } from "../db/catalog-schema";
import type { Database } from "../db/client";
import { itemName } from "../orders/item-name";

export type PricedCart =
  | { readonly ok: true; readonly cart: CartSummary }
  | { readonly ok: false; readonly reason: "empty" | "unavailable" | "stock"; readonly name?: string };

/** First line that cannot be bought, or asks for more than what is left; each line is a different variant. */
async function findShort(db: Database, items: readonly CartItem[]): Promise<CartItem | undefined> {
  const unavailable = items.find((item) => !item.choice.available);
  if (unavailable) return unavailable;
  const ids = items.flatMap((item) => item.choice.variantId ?? []);
  if (ids.length === 0) return undefined;
  const limited = await db
    .select({ id: catalogVariants.id, stock: catalogVariants.stock })
    .from(catalogVariants)
    .where(and(inArray(catalogVariants.id, ids), eq(catalogVariants.trackInventory, true), eq(catalogVariants.allowBackorder, false)));
  const stock = new Map(limited.map((row) => [row.id, row.stock]));
  return items.find((item) => (stock.get(item.choice.variantId ?? "") ?? Infinity) < item.quantity);
}

/**
 * Prices the cart from the catalog read fresh (never a cached price at payment time), then
 * checks stock. Without a database (local setup) the catalog of the code applies. If the
 * catalog cannot be read, payment stops.
 */
export async function priceCartFresh(db: Database | null, rawLines: unknown): Promise<PricedCart> {
  // In production a missing database means no stock, visibility or order recording: stop.
  if (!db && process.env.NODE_ENV === "production") return { ok: false, reason: "unavailable" };
  try {
    const { products } = db ? await readCatalog(db) : FALLBACK_CATALOG;
    const cart = summarizeCart(parseCartLines(rawLines), lookupIn(products));
    if (cart.items.length === 0) return { ok: false, reason: "empty" };
    const short = db ? await findShort(db, cart.items) : undefined;
    if (short) return { ok: false, reason: "stock", name: itemName(short.product.name, short.choice.name) };
    return { ok: true, cart };
  } catch (cause: unknown) {
    console.error("[checkout] Catalog unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return { ok: false, reason: "unavailable" };
  }
}
