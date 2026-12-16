"use client";

import { useMemo } from "react";
import { useProductLookup } from "../catalog/catalog-provider";
import { clearHistory, useRecentlyViewed } from "@/lib/history/recently-viewed-store";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { ProductGrid } from "../product/product-grid";
import { ButtonLink } from "../ui/button";
import { AccountNotice } from "./account-notice";

export function RecentlyViewedList() {
  const slugs = useRecentlyViewed();
  const lookup = useProductLookup();
  const products = useMemo(() => slugs.flatMap((slug) => lookup(slug) ?? []), [slugs, lookup]);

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
      <AccountNotice title="Aucun produit consulté récemment.">
        <ButtonLink href={routes.shop} className="mt-3">
          Découvrir la boutique
        </ButtonLink>
      </AccountNotice>
    );
  }
  return (
    <div className="space-y-6">
      <ProductGrid products={products} />
      <button type="button" onClick={clearHistory} className="text-mauve-deep underline-offset-4 hover:underline">
        Effacer l’historique
      </button>
    </div>
  );
}
