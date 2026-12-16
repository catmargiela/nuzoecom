import { getProductsByCollection } from "@/lib/catalog/queries";
import { ProductGrid } from "../product/product-grid";
import { SectionTitle } from "../ui/section-title";

export function FeaturedProducts() {
  return (
    <section aria-labelledby="essentiels" className="mx-auto max-w-7xl px-5 py-14 lg:px-10 lg:py-16">
      <SectionTitle id="essentiels">Nos essentiels</SectionTitle>
      <ProductGrid products={getProductsByCollection("essentiels")} className="mt-10" />
    </section>
  );
}
