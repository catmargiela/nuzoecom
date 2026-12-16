import type { Product } from "@/lib/catalog/types";
import { pluralize } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ProductGrid } from "../product/product-grid";
import { ButtonLink } from "../ui/button";
import { CatalogFilter } from "./catalog-filter";

interface CatalogViewProps {
  eyebrow: string;
  title: string;
  description: string;
  products: readonly Product[];
  activeHref: string;
}

export function CatalogView({ eyebrow, title, description, products, activeHref }: CatalogViewProps) {
  return (
    <>
      <header className="border-b border-line/70 bg-blush/60">
        <div className="mx-auto max-w-7xl px-5 py-14 text-center lg:px-10 lg:py-20">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-4 font-display text-5xl italic lg:text-6xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-ink-soft">{description}</p>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 lg:px-10 lg:py-14">
        <CatalogFilter activeHref={activeHref} />
        {products.length === 0 ? (
          <div className="mt-16 flex flex-col items-center gap-6 text-center">
            <p className="font-display text-2xl italic">De nouvelles pièces arrivent bientôt.</p>
            <ButtonLink href={routes.shop}>Voir toute la boutique</ButtonLink>
          </div>
        ) : (
          <>
            <p className="mt-10 text-[0.95rem] text-ink-soft">{pluralize(products.length, "produit")}</p>
            <ProductGrid products={products} className="mt-4" />
          </>
        )}
      </div>
    </>
  );
}

export function CatalogSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-64 border-b border-line/70 bg-blush/60" />
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-14 lg:grid-cols-4 lg:px-10">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="aspect-[4/5] rounded-[4px] bg-blush" />
        ))}
      </div>
    </div>
  );
}
