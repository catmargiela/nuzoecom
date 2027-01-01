import { CODE_COLLECTIONS, isCategory } from "./categories";
import { CODE_PRODUCTS } from "./code-products";
import type { CodeColor, CodeProduct } from "./code-types";
import { COLORS } from "./colors";
import type { Catalog, Choice, Product } from "./types";

function toChoice(product: CodeProduct, color: CodeColor): Choice {
  return {
    id: color,
    ...COLORS[color],
    variantId: null,
    priceCents: product.priceCents,
    compareAtCents: null,
    available: true,
    left: null,
    images: product.colorGalleries?.[color] ?? product.gallery,
  };
}

function toProduct(product: CodeProduct): Product {
  const [first, ...rest] = product.colors;
  const { slug, name, tagline, description, highlights, image, isNew } = product;
  return {
    slug, name, tagline, description, highlights, image, isNew,
    seoTitle: "",
    seoDescription: "",
    choiceLabel: "Coloris",
    choices: [toChoice(product, first), ...rest.map((color) => toChoice(product, color))],
  };
}

/** The catalog of the code: at build time, where there is no database, and when it is down. */
export const FALLBACK_CATALOG: Catalog = {
  products: CODE_PRODUCTS.map(toProduct),
  offSale: [],
  collections: CODE_COLLECTIONS.map((collection) => ({
    ...collection,
    isCategory: isCategory(collection.slug),
    productSlugs: CODE_PRODUCTS.filter(
      (product) => product.category === collection.slug || product.collections.some((slug) => slug === collection.slug),
    ).map((product) => product.slug),
  })),
};
