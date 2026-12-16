import "server-only";
import { lookupIn } from "../catalog/availability";
import { PRODUCTS } from "../catalog/products";
import { applySettings, readProductSettings } from "../catalog/settings";
import { parseCartLines, summarizeCart, type CartSummary } from "../cart/cart-lines";
import type { Database } from "../db/client";

export type PricedCart =
  | { readonly ok: true; readonly cart: CartSummary }
  | { readonly ok: false; readonly reason: "empty" | "unavailable" | "stock"; readonly name?: string };

/**
 * Prices the cart from the catalog with the back-office settings read fresh (never a
 * cached price at payment time), then checks stock. Without a database (local setup)
 * the defaults from the code apply. If the settings cannot be read, payment stops.
 */
export async function priceCartFresh(db: Database | null, rawLines: unknown): Promise<PricedCart> {
  // In production a missing database means no stock, visibility or order recording: stop.
  if (!db && process.env.NODE_ENV === "production") return { ok: false, reason: "unavailable" };
  let products = PRODUCTS;
  if (db) {
    try {
      products = [...applySettings(PRODUCTS, await readProductSettings(db))];
    } catch (cause: unknown) {
      console.error("[checkout] Product settings unavailable:", cause instanceof Error ? cause.name : "unknown error");
      return { ok: false, reason: "unavailable" };
    }
  }
  const cart = summarizeCart(parseCartLines(rawLines), lookupIn(products));
  if (cart.items.length === 0) return { ok: false, reason: "empty" };

  // Stock is per product, all colours together.
  const wanted = new Map<string, number>();
  for (const item of cart.items) wanted.set(item.slug, (wanted.get(item.slug) ?? 0) + item.quantity);
  const short = cart.items.find((item) => item.product.stock !== undefined && item.product.stock < (wanted.get(item.slug) ?? 0));
  if (short) return { ok: false, reason: "stock", name: short.product.name };
  return { ok: true, cart };
}
