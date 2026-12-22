import Link from "next/link";
import { BackLink } from "@/components/ui/back-link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ProductForm } from "@/components/admin/product-form";
import { resetProductAction } from "@/lib/admin/actions";
import { adminProducts, eurosInput } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

async function ProductEditor({ params }: Pick<PageProps<"/admin/produits/[slug]">, "params">) {
  const { slug } = await params;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const product = (await adminProducts(db)).find((candidate) => candidate.slug === slug);
  if (!product) notFound();

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl italic">{product.name}</h1>
        <Link href={routes.product(product.slug)} className="text-mauve-deep underline-offset-4 hover:underline">
          Voir dans la boutique
        </Link>
      </header>
      <ProductForm
        initial={{
          slug: product.slug,
          name: product.name,
          tagline: product.tagline,
          description: product.description,
          highlights: product.highlights.join("\n"),
          price: eurosInput(product.priceCents),
          compareAt: eurosInput(product.compareAtCents),
          stock: product.stock === undefined ? "" : String(product.stock),
          hidden: product.hidden === true,
          isNew: product.isNew,
        }}
      />
      <form action={resetProductAction} className="border-t border-line pt-6">
        <input type="hidden" name="slug" value={product.slug} />
        <button type="submit" className="text-sm text-mauve-deep underline-offset-4 hover:underline">
          Rétablir les valeurs d’origine (prix, textes ; stock non suivi, produit visible)
        </button>
      </form>
    </div>
  );
}

export default function AdminProductPage({ params }: PageProps<"/admin/produits/[slug]">) {
  return (
    <>
      <BackLink href={routes.adminProducts}>Produits</BackLink>
      <div className="mt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
          <ProductEditor params={params} />
        </Suspense>
      </div>
    </>
  );
}
