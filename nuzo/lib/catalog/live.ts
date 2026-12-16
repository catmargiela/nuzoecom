import "server-only";
import { PRODUCTS } from "./products";
import { applySettings, getCachedProductSettings } from "./settings";
import type { CategorySlug, CollectionSlug, Product } from "./types";

/*
 * The catalog as the shop shows it: products from the code with the back-office
 * changes applied. Server side only; client components read it from CatalogProvider.
 */

/** Every product, hidden ones included (orders, carts and the back office still need them). */
export async function getAllLiveProducts(): Promise<readonly Product[]> {
  return applySettings(PRODUCTS, await getCachedProductSettings());
}

/** Products on sale in the shop. */
export async function getLiveProducts(): Promise<readonly Product[]> {
  return (await getAllLiveProducts()).filter((product) => !product.hidden);
}

export async function getLiveProduct(slug: string): Promise<Product | undefined> {
  return (await getLiveProducts()).find((product) => product.slug === slug);
}

export async function getLiveProductsByCategory(slug: CategorySlug): Promise<readonly Product[]> {
  return (await getLiveProducts()).filter((product) => product.category === slug);
}

export async function getLiveProductsByCollection(slug: CollectionSlug): Promise<readonly Product[]> {
  return (await getLiveProducts()).filter((product) => product.collections.includes(slug));
}

export async function getLiveRelatedProducts(product: Product, limit = 4): Promise<readonly Product[]> {
  return (await getLiveProducts()).filter((candidate) => candidate.slug !== product.slug).slice(0, limit);
}
