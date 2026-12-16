import { CATEGORIES, COLLECTIONS } from "./categories";
import { PRODUCTS } from "./products";
import type {
  Category,
  CategorySlug,
  Collection,
  CollectionSlug,
  Product,
} from "./types";

export const ALL_PRODUCTS = PRODUCTS;

export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find((product) => product.slug === slug);
}

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function getCollection(slug: string): Collection | undefined {
  return COLLECTIONS.find((collection) => collection.slug === slug);
}

export function getProductsByCategory(slug: CategorySlug): readonly Product[] {
  return PRODUCTS.filter((product) => product.category === slug);
}

export function getProductsByCollection(slug: CollectionSlug): readonly Product[] {
  return PRODUCTS.filter((product) => product.collections.includes(slug));
}

export function getRelatedProducts(product: Product, limit = 4): readonly Product[] {
  return PRODUCTS.filter((candidate) => candidate.slug !== product.slug).slice(0, limit);
}
