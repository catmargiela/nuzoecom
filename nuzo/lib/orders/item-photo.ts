import type { StaticImageData } from "next/image";
import { isColorId } from "../catalog/colors";
import { galleryFor } from "../catalog/gallery";
import { getProduct } from "../catalog/queries";

/** Photo of an ordered product in its colour; undefined once the product has left the catalog. */
export function orderItemPhoto(slug: string, colorId: string): StaticImageData | undefined {
  const product = getProduct(slug);
  return product && isColorId(colorId) ? galleryFor(product, colorId)[0] : product?.image;
}
