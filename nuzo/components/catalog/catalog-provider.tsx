"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { lookupIn, type ProductLookup } from "@/lib/catalog/availability";
import type { Product } from "@/lib/catalog/types";

/** Products on sale, as set in the back office. */
const CatalogContext = createContext<readonly Product[]>([]);

interface CatalogProviderProps {
  products: readonly Product[];
  children: ReactNode;
}

/** Gives client components the live catalog (prices, stock, visibility from the back office). */
export function CatalogProvider({ products, children }: CatalogProviderProps) {
  return <CatalogContext.Provider value={products}>{children}</CatalogContext.Provider>;
}

/** Lookup by slug against the live catalog; hidden products come back undefined. */
export function useProductLookup(): ProductLookup {
  const products = useContext(CatalogContext);
  return useMemo(() => lookupIn(products), [products]);
}
