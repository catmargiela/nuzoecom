import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { PriceTag } from "@/components/product/price-tag";
import { adminProducts } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

function stockText(stock: number | undefined): string {
  if (stock === undefined) return "Non suivi";
  return stock === 0 ? "Rupture" : `${stock} en stock`;
}

async function ProductsTable() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const products = await adminProducts(db);
  return (
    <table className="w-full text-left">
      <thead className="border-b border-line text-sm text-ink-soft">
        <tr><th className="py-2">Produit</th><th>Prix</th><th>Stock</th><th>Boutique</th></tr>
      </thead>
      <tbody className="divide-y divide-line">
        {products.map((product) => (
          <tr key={product.slug}>
            <td className="py-3">
              <Link href={routes.adminProduct(product.slug)} className="flex items-center gap-4 text-mauve-deep underline-offset-4 hover:underline">
                <Image src={product.image} alt="" width={64} height={50} className="rounded-[3px] object-cover" />
                {product.name}
              </Link>
            </td>
            <td><PriceTag product={product} /></td>
            <td className={product.stock === 0 ? "text-mauve-deep" : ""}>{stockText(product.stock)}</td>
            <td>{product.hidden ? "Masqué" : product.isNew ? "En ligne · nouveauté" : "En ligne"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AdminProductsPage() {
  return (
    <section aria-labelledby="products">
      <h1 id="products" className="font-display text-4xl italic">Produits</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Prix, promotions, stock, visibilité et textes se modifient ici. Le stock baisse tout seul à chaque commande payée.
        Les photos et l’ajout d’un nouveau produit se font dans le code du site.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <ProductsTable />
        </Suspense>
      </div>
    </section>
  );
}
