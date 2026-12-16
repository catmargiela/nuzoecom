import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { ColorDots } from "./color-dots";
import { PriceTag, StockNote } from "./price-tag";
import { WishlistButton } from "./wishlist-button";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[4px] bg-blush shadow-[0_1px_3px_rgba(90,50,54,0.06),0_12px_30px_-22px_rgba(90,50,54,0.35)]">
      <Link href={routes.product(product.slug)} className="flex flex-1 flex-col">
        <span className="relative block aspect-[224/171] overflow-hidden">
          <Image
            src={product.image}
            alt={product.name}
            fill
            placeholder="blur"
            sizes="(min-width: 1024px) 300px, 50vw"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        </span>
        <span className="flex flex-1 flex-col gap-0.5 px-4 pt-4 pb-5 sm:px-5">
          <span className="font-display text-[1.3rem] leading-tight font-medium sm:text-[1.4rem]">
            {product.name}
          </span>
          <PriceTag product={product} className="text-[1.05rem]" />
          <StockNote stock={product.stock} />
          <span className="mt-2.5">
            <ColorDots colors={product.colors} />
          </span>
        </span>
      </Link>
      {product.isNew && (
        <span className="absolute top-3 left-3 rounded-[3px] bg-mauve px-2.5 py-1 text-[0.68rem] tracking-[0.16em] text-ivory uppercase">
          Nouveauté
        </span>
      )}
      <WishlistButton slug={product.slug} name={product.name} className="absolute top-2.5 right-2.5" />
    </article>
  );
}
