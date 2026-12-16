import { getCategory, ALL_PRODUCTS } from "./catalog/queries";
import type { Product } from "./catalog/types";

function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function searchableText(product: Product): string {
  return normalize(
    [product.name, product.tagline, getCategory(product.category)?.name ?? ""].join(" "),
  );
}

/** Accent- and case-insensitive search; every word of the query must match. */
export function searchProducts(query: string): readonly Product[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return ALL_PRODUCTS;
  return ALL_PRODUCTS.filter((product) => {
    const haystack = searchableText(product);
    return terms.every((term) => haystack.includes(term));
  });
}
