import type { StaticImageData } from "next/image";

/** Address of an uploaded photo, or a file of the repository. */
export type ShopImage = string | StaticImageData;

/** What the customer picks on a product page: one variant, most often a colour. */
export interface Choice {
  /** Stable key kept in carts and orders ("rose"). */
  readonly id: string;
  /** "Rose poudré", or "" for a product sold in a single version. */
  readonly name: string;
  /** Colour of the swatch, null when the choice is not a colour. */
  readonly hex: string | null;
  /** Row that holds its price and stock; null for the fallback catalog. */
  readonly variantId: string | null;
  readonly priceCents: number;
  /** Former price, struck through. */
  readonly compareAtCents: number | null;
  readonly available: boolean;
  /** Units left when they are few; null otherwise: the exact stock stays private. */
  readonly left: number | null;
  /** Photos shown when it is picked, its own first. */
  readonly images: readonly ShopImage[];
}

export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly seoTitle: string;
  readonly seoDescription: string;
  /** Photo of the product cards. */
  readonly image: ShopImage | null;
  /** "Coloris", or the names of its options. */
  readonly choiceLabel: string;
  readonly choices: readonly [Choice, ...Choice[]];
  readonly isNew: boolean;
}

export interface Collection {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  /** A family of products, under "Boutique"; the others are selections, under "Collections". */
  readonly isCategory: boolean;
  /** Products on sale, in display order. */
  readonly productSlugs: readonly string[];
}

export interface Catalog {
  /** Products on sale. */
  readonly products: readonly Product[];
  /** Drafts and archives: only for the photos of past orders, never sent to the browser. */
  readonly offSale: readonly Product[];
  /** Published ones, in menu order. */
  readonly collections: readonly Collection[];
}
