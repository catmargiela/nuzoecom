import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/catalog-view";
import { getLiveProducts } from "@/lib/catalog/live";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Boutique",
  description: "Rangements, miroirs et accessoires beauté NUZO : l’ordre, en toute élégance.",
};

export default async function ShopPage() {
  return (
    <CatalogView
      eyebrow="La boutique"
      title="Tous nos rangements"
      description="Des pièces élégantes et fonctionnelles pour que chaque chose trouve sa belle place."
      products={await getLiveProducts()}
      activeHref={routes.shop}
    />
  );
}
