import Image from "next/image";
import type { ShopImage } from "@/lib/catalog/types";

interface ProductPhotoProps {
  /** Nothing is drawn without a photo: the frame keeps its background. */
  src: ShopImage | null | undefined;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
}

/** Product photo filling its frame, whether it was uploaded in the back office or comes from the repository. */
export function ProductPhoto({ src, alt, sizes, className = "object-cover", preload = false }: ProductPhotoProps) {
  if (!src) return null;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      preload={preload}
      placeholder={typeof src === "string" ? "empty" : "blur"}
      // Photos hosted elsewhere are shown as they are: the resizer only accepts known hosts.
      unoptimized={typeof src === "string" && !src.startsWith("/")}
      sizes={sizes}
      className={className}
    />
  );
}
