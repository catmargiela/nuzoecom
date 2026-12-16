"use client";

import { useMemo } from "react";
import { useProductLookup } from "../catalog/catalog-provider";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { useWishlist } from "@/lib/wishlist/wishlist-store";
import { ProductGrid } from "../product/product-grid";
import { ButtonLink } from "../ui/button";
import { HeartIcon } from "../ui/icons";

export function FavoritesList() {
  const slugs = useWishlist();
  const lookup = useProductLookup();
  const products = useMemo(
    () => slugs.flatMap((slug) => lookup(slug) ?? []),
    [slugs, lookup],
  );

  const hydrated = useHydrated();
  // Saved in this browser only: wait for it rather than flash an empty list.
  if (!hydrated) {
    return (
      <div role="status" className="h-72 animate-pulse rounded-[4px] bg-shell/60">
        <span className="sr-only">Chargement…</span>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center gap-5 rounded-[4px] border border-dashed border-line px-6 py-14 text-center">
        <HeartIcon className="text-4xl text-ink-soft" />
        <p className="font-display text-2xl italic">Vous n’avez pas encore de favoris.</p>
        <p className="max-w-sm text-ink-soft">
          Touchez le cœur d’un produit pour le retrouver ici lors de votre prochaine visite.
        </p>
        <ButtonLink href={routes.shop}>Découvrir la boutique</ButtonLink>
      </div>
    );
  }

  return <ProductGrid products={products} />;
}
