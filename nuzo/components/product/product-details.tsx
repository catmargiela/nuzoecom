import { galleriesByColor } from "@/lib/catalog/gallery";
import { getLiveRelatedProducts } from "@/lib/catalog/live";
import { getCategory } from "@/lib/catalog/queries";
import type { Product } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { Breadcrumb } from "../ui/breadcrumb";
import { BoxIcon, ShieldIcon, TruckIcon } from "../ui/icons";
import { SectionTitle } from "../ui/section-title";
import { PriceTag, StockNote } from "./price-tag";
import { RecentlyViewedTracker } from "./recently-viewed-tracker";
import { ColorSelectionProvider } from "./color-selection";
import { ProductGallery } from "./product-gallery";
import { ProductGrid } from "./product-grid";
import { ProductPurchase } from "./product-purchase";

const PROMISES = [
  { icon: TruckIcon, text: "Livraison suivie en 7 à 15 jours ouvrés" },
  { icon: BoxIcon, text: "Retours sous 14 jours après réception" },
  { icon: ShieldIcon, text: "Paiement 100 % sécurisé" },
] as const;

export async function ProductDetails({ product }: { product: Product }) {
  const category = getCategory(product.category);

  return (
    <>
      <div className="mx-auto max-w-7xl px-5 pt-8 pb-16 lg:px-10 lg:pt-10">
        <Breadcrumb
          items={[
            { label: "Accueil", href: routes.home },
            { label: "Boutique", href: routes.shop },
            ...(category ? [{ label: category.name, href: routes.category(category.slug) }] : []),
            { label: product.name },
          ]}
        />
        <RecentlyViewedTracker slug={product.slug} />
        <ColorSelectionProvider initialColorId={product.colors[0]}>
          <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <ProductGallery galleries={galleriesByColor(product)} name={product.name} />
            <div className="lg:pt-4">
              {category && <p className="eyebrow">{category.name}</p>}
              <h1 className="mt-3 font-display text-[2.8rem] leading-[1.05] font-medium sm:text-6xl">
                {product.name}
              </h1>
              <p className="mt-3 flex flex-wrap items-baseline gap-4 text-2xl">
                <PriceTag product={product} />
                <StockNote stock={product.stock} />
              </p>
              <p className="mt-5 max-w-lg text-lg text-ink-soft italic">{product.tagline}</p>
              <ProductPurchase
                slug={product.slug}
                name={product.name}
                priceCents={product.priceCents}
                colors={product.colors}
                soldOut={product.stock === 0}
              />
              <ul className="mt-8 space-y-3 border-t border-line pt-6 text-[0.98rem]">
                {PROMISES.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3">
                    <Icon className="shrink-0 text-[1.35rem] text-mauve" />
                    {text}
                  </li>
                ))}
              </ul>
              <section aria-labelledby="description" className="mt-10">
                <h2 id="description" className="font-display text-[1.75rem]">
                  Description
                </h2>
                <p className="mt-3 leading-relaxed">{product.description}</p>
                <ul className="mt-4 space-y-1.5">
                  {product.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7em] h-px w-4 shrink-0 bg-mauve" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </ColorSelectionProvider>
      </div>
      <section aria-labelledby="related" className="mx-auto max-w-7xl px-5 pb-20 lg:px-10">
        <SectionTitle id="related">Vous aimerez aussi</SectionTitle>
        <ProductGrid products={await getLiveRelatedProducts(product)} className="mt-10" />
      </section>
    </>
  );
}
