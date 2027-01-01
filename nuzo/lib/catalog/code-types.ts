import type { StaticImageData } from "next/image";

/* Shapes of the catalog written in the code, the fallback of the one in the database. */

export type CodeColor = "rose" | "sable" | "ivoire" | "leopard" | "peluche" | "beige" | "blanc" | "gris" | "noir";

export type CodeGallery = readonly [StaticImageData, ...StaticImageData[]];

export interface CodeProduct {
  readonly slug: string;
  readonly name: string;
  /** Price in euro cents, to avoid floating-point rounding. */
  readonly priceCents: number;
  readonly category: "rangements" | "miroirs" | "accessoires";
  readonly collections: readonly ("nouveautes" | "essentiels")[];
  readonly isNew: boolean;
  /** Image used on product cards. */
  readonly image: StaticImageData;
  readonly gallery: CodeGallery;
  /** Photos of each colour. Falls back to `gallery`. */
  readonly colorGalleries?: Partial<Record<CodeColor, CodeGallery>>;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly colors: readonly [CodeColor, ...CodeColor[]];
}
