import type { ReactNode } from "react";
import { getLiveProducts } from "@/lib/catalog/live";
import { CatalogProvider } from "./catalog-provider";

interface LiveCatalogProps {
  children: ReactNode;
}

/**
 * Reads the cached live catalog once for the whole page and hands it to the client.
 * Only products on sale: hidden ones never reach the browser.
 */
export async function LiveCatalog({ children }: LiveCatalogProps) {
  return <CatalogProvider products={await getLiveProducts()}>{children}</CatalogProvider>;
}
