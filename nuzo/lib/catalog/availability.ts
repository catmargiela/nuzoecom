import type { Choice, Product } from "./types";

export type ProductLookup = (slug: string) => Product | undefined;

export function lookupIn(products: readonly Product[]): ProductLookup {
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  return (slug) => bySlug.get(slug);
}

export function findChoice(product: Product, choiceId: string): Choice | undefined {
  return product.choices.find((choice) => choice.id === choiceId);
}

/** The choice a product page opens on: the first one that can be bought. */
export function firstChoice(product: Product): Choice {
  return product.choices.find((choice) => choice.available) ?? product.choices[0];
}

/** Lowest price that can be bought, as shown on product cards, and whether some cost more. */
export function priceOf(product: Product): { readonly cheapest: Choice; readonly varies: boolean } {
  const onSale = product.choices.filter((choice) => choice.available);
  const choices = onSale.length > 0 ? onSale : product.choices;
  const cheapest = choices.reduce((best, choice) => (choice.priceCents < best.priceCents ? choice : best), firstChoice(product));
  return { cheapest, varies: choices.some((choice) => choice.priceCents !== cheapest.priceCents) };
}
