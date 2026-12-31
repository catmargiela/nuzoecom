import type { StaticImageData } from "next/image";

export type ColorId = "rose" | "sable" | "ivoire" | "leopard" | "peluche" | "beige" | "blanc" | "gris" | "noir";

export type ColorOption = {
  readonly id: ColorId;
  readonly name: string;
  readonly hex: string;
};

export type CategorySlug = "rangements" | "miroirs" | "accessoires";

export type CollectionSlug = "nouveautes" | "essentiels";

export type Category = {
  readonly slug: CategorySlug;
  readonly name: string;
  readonly description: string;
  readonly image: StaticImageData;
};

export type Collection = {
  readonly slug: CollectionSlug;
  readonly name: string;
  readonly description: string;
  readonly image: StaticImageData;
};

/** Ordered product photos, the first one being the main view. */
export type Gallery = readonly [StaticImageData, ...StaticImageData[]];

export type Product = {
  readonly slug: string;
  readonly name: string;
  /** Price in euro cents, to avoid floating-point rounding. */
  readonly priceCents: number;
  readonly category: CategorySlug;
  readonly collections: readonly CollectionSlug[];
  readonly isNew: boolean;
  /** Image used on product cards and in the cart. */
  readonly image: StaticImageData;
  /** Images shown on the product page, the first one being the main view. */
  readonly gallery: Gallery;
  /** Photos of each colour, shown when that colour is picked. Falls back to `gallery`. */
  readonly colorGalleries?: Partial<Record<ColorId, Gallery>>;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly colors: readonly [ColorId, ...ColorId[]];
  /** Former price, struck through (set from the back office). */
  readonly compareAtCents?: number;
  /** Units left; undefined when stock is not tracked (set from the back office). */
  readonly stock?: number;
  /** Hidden from the shop (set from the back office). */
  readonly hidden?: boolean;
};
