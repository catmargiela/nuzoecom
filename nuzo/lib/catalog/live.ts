import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import { getDb } from "../db/client";
import { lookupIn } from "./availability";
import { FALLBACK_CATALOG } from "./fallback";
import { readCatalog } from "./read";
import type { Catalog, Collection, Product } from "./types";

/*
 * The catalog as the shop shows it, read from the back office's tables. Server side only;
 * client components get the products on sale from CatalogProvider.
 */

/** Cache tag of everything derived from the catalog, refreshed after a sale. */
export const CATALOG_TAG = "catalog";

/** Last catalog read by this server: better than the code's when the database is down. */
let lastRead: Catalog | null = null;

/**
 * Cached for a minute: the back office (Go) cannot clear this cache, so its changes must
 * appear by themselves. Never used to charge: payments read the catalog fresh.
 */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheTag(CATALOG_TAG);
  const db = getDb();
  if (!db) {
    // At build time above all: pages must leave this catalog at their first visit.
    cacheLife({ stale: 300, revalidate: 1, expire: 300 });
    return FALLBACK_CATALOG;
  }
  try {
    const catalog = await readCatalog(db);
    lastRead = catalog;
    cacheLife("minutes");
    return catalog;
  } catch (cause: unknown) {
    // Retried within seconds. Not under 5 minutes of `expire`: pages could no longer hold it.
    cacheLife({ stale: 300, revalidate: 5, expire: 300 });
    console.error("[catalog] Catalog unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return lastRead ?? FALLBACK_CATALOG;
  }
}

/** Read at most once per request, for addresses the cached catalog does not know. */
const readNow = cache(async (): Promise<Catalog | null> => {
  await connection();
  const db = getDb();
  return db ? readCatalog(db) : null;
});

/*
 * A page opened for the first time may be rendered with the catalog kept with its template,
 * older than the product or collection asked for: these two look again before "not found".
 */

export async function findProductPage(slug: string): Promise<Product | undefined> {
  return (await getLiveProduct(slug)) ?? (await readNow())?.products.find((product) => product.slug === slug);
}

interface CollectionPage {
  readonly collection: Collection;
  /** In the order chosen in the back office. */
  readonly products: readonly Product[];
}

export async function findCollectionPage(slug: string, isCategory: boolean): Promise<CollectionPage | undefined> {
  const pageIn = (catalog: Catalog | null): CollectionPage | undefined => {
    const collection = catalog?.collections.find((candidate) => candidate.slug === slug && candidate.isCategory === isCategory);
    return catalog && collection ? { collection, products: productsIn(catalog, collection) } : undefined;
  };
  return pageIn(await getCatalog()) ?? pageIn(await readNow());
}

function productsIn({ products }: Catalog, collection: Collection): readonly Product[] {
  const lookup = lookupIn(products);
  return collection.productSlugs.flatMap((slug) => lookup(slug) ?? []);
}

/** Products on sale in the shop. */
export async function getLiveProducts(): Promise<readonly Product[]> {
  return (await getCatalog()).products;
}

export async function getLiveProduct(slug: string): Promise<Product | undefined> {
  return (await getLiveProducts()).find((product) => product.slug === slug);
}

/** A product even if it has left the shop, for past orders. */
export async function findAnyProduct(slug: string): Promise<Product | undefined> {
  const { products, offSale } = await getCatalog();
  return [...products, ...offSale, ...FALLBACK_CATALOG.products].find((product) => product.slug === slug);
}

export async function getCategories(): Promise<readonly Collection[]> {
  return (await getCatalog()).collections.filter((collection) => collection.isCategory);
}

export async function getSelections(): Promise<readonly Collection[]> {
  return (await getCatalog()).collections.filter((collection) => !collection.isCategory);
}

/** Products of a collection, in the order chosen in the back office. */
export async function getProductsOf(slug: string): Promise<readonly Product[]> {
  const catalog = await getCatalog();
  const collection = catalog.collections.find((candidate) => candidate.slug === slug);
  return collection ? productsIn(catalog, collection) : [];
}

export async function getLiveRelatedProducts(product: Product, limit = 4): Promise<readonly Product[]> {
  return (await getLiveProducts()).filter((candidate) => candidate.slug !== product.slug).slice(0, limit);
}
