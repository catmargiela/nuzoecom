import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, type Database } from "../db/client";
import { productSettings } from "../db/schema";
import type { Product } from "./types";

/** Cache tag of everything derived from the product settings. */
export const CATALOG_TAG = "catalog";

export type ProductSetting = typeof productSettings.$inferSelect;
export type ProductSettings = Readonly<Record<string, ProductSetting>>;

/** Fresh read, no cache: for payments, where a stale price or stock is not acceptable. */
export async function readProductSettings(db: Database): Promise<ProductSettings> {
  const rows = await db.select().from(productSettings);
  return Object.fromEntries(rows.map((row) => [row.slug, row]));
}

/**
 * Cached read for display (shop pages, menus). Refreshed at once when the back office
 * saves (updateTag) and after a sale changes stock (revalidateTag). Without a database,
 * or if it cannot be reached, the shop shows the defaults from the code.
 */
export async function getCachedProductSettings(): Promise<ProductSettings> {
  "use cache";
  cacheTag(CATALOG_TAG);
  const db = getDb();
  if (!db) {
    cacheLife("hours");
    return {};
  }
  try {
    const settings = await readProductSettings(db);
    cacheLife("hours");
    return settings;
  } catch (cause: unknown) {
    // An outage must not stick: retry within seconds instead of showing defaults for an hour.
    cacheLife("seconds");
    console.error("[catalog] Product settings unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return {};
  }
}

/** A catalog product with its back-office changes applied. */
export function applySetting(product: Product, setting: ProductSetting | undefined): Product {
  if (!setting) return product;
  const priceCents = setting.priceCents ?? product.priceCents;
  const compareAt = setting.compareAtCents;
  return {
    ...product,
    name: setting.name ?? product.name,
    tagline: setting.tagline ?? product.tagline,
    description: setting.description ?? product.description,
    highlights: setting.highlights ?? product.highlights,
    priceCents,
    isNew: setting.isNew ?? product.isNew,
    hidden: setting.hidden,
    ...(compareAt !== null && compareAt > priceCents ? { compareAtCents: compareAt } : {}),
    ...(setting.stock !== null ? { stock: setting.stock } : {}),
  };
}

export function applySettings(products: readonly Product[], settings: ProductSettings): readonly Product[] {
  return products.map((product) => applySetting(product, settings[product.slug]));
}
