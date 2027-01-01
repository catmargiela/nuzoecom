import type { ReactNode } from "react";
import { getLiveProducts } from "@/lib/catalog/live";
import { getShopSettings } from "@/lib/settings/live";
import { SettingsProvider } from "../settings-provider";
import { CatalogProvider } from "./catalog-provider";

interface LiveCatalogProps {
  children: ReactNode;
}

/**
 * Reads the cached live catalog and settings once for the whole page and hands them to the client.
 * Only products on sale: hidden ones never reach the browser.
 */
export async function LiveCatalog({ children }: LiveCatalogProps) {
  const [products, settings] = await Promise.all([getLiveProducts(), getShopSettings()]);
  return (
    <SettingsProvider settings={settings}>
      <CatalogProvider products={products}>{children}</CatalogProvider>
    </SettingsProvider>
  );
}
