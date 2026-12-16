import "server-only";
import { PRODUCTS } from "../catalog/products";
import { applySettings, readProductSettings } from "../catalog/settings";
import type { Product } from "../catalog/types";
import type { Database } from "../db/client";

/** The catalog with settings read fresh (the back office never shows a cached value). */
export async function adminProducts(db: Database): Promise<readonly Product[]> {
  return applySettings(PRODUCTS, await readProductSettings(db));
}

/** Cents → "24,90" for an input. */
export function eurosInput(cents: number | undefined): string {
  return cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");
}
