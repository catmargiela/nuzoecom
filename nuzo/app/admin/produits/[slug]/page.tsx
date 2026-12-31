import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminBadge, adminButton, AdminCard, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { ConfirmButton } from "@/components/admin/confirm-button";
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
    <AdminPage
      narrow
      title={product.name}
      badge={product.hidden ? <AdminBadge>Masqué</AdminBadge> : <AdminBadge tone="success">En ligne</AdminBadge>}
      back={{ href: routes.adminProducts, label: "Produits" }}
      actions={
        <Link href={routes.product(product.slug)} className={adminButton("secondary")}>Voir dans la boutique</Link>
      }
    >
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
      <AdminCard title="Valeurs d’origine">
        <form action={resetProductAction} className="flex flex-wrap items-center justify-between gap-3">
          <input type="hidden" name="slug" value={product.slug} />
          <p className="text-ink-soft">Remet le prix et les textes de départ, avec un stock non suivi et un produit visible.</p>
          <ConfirmButton question={`Rétablir les valeurs d’origine de « ${product.name} » ? Vos modifications seront perdues.`}>Rétablir</ConfirmButton>
        </form>
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminProductPage({ params }: PageProps<"/admin/produits/[slug]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ProductEditor params={params} />
    </Suspense>
  );
}
