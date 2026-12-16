import type { ColorId, Gallery, Product } from "./types";

export interface ColorGallery {
  readonly colorId: ColorId;
  readonly images: Gallery;
}

/** Photos of a product in one colour, or its default gallery when that colour has none. */
export function galleryFor(product: Product, colorId: ColorId): Gallery {
  return product.colorGalleries?.[colorId] ?? product.gallery;
}

/** One gallery per available colour, in the product's colour order. */
export function galleriesByColor(product: Product): readonly [ColorGallery, ...ColorGallery[]] {
  const toGallery = (colorId: ColorId): ColorGallery => ({ colorId, images: galleryFor(product, colorId) });
  const [first, ...rest] = product.colors;
  return [toGallery(first), ...rest.map(toGallery)];
}
