import type { Product } from "./types";

/** True when the product can be bought (on sale and, if stock is tracked, in stock). */
export function isAvailable(product: Product): boolean {
  return !product.hidden && (product.stock === undefined || product.stock > 0);
}

/** Looks a product up by slug; hidden products are treated as gone. */
export type ProductLookup = (slug: string) => Product | undefined;

export function lookupIn(products: readonly Product[]): ProductLookup {
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  return (slug) => {
    const product = bySlug.get(slug);
    return product && !product.hidden ? product : undefined;
  };
}
