import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminCard, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { ProductsTable } from "@/components/admin/products-table";
import { adminProducts } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";

async function Products() {
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const products = await adminProducts(db);
  return (
    <AdminPage
      title="Produits"
      subtitle="Prix, promotions, stock, visibilité et textes se modifient ici. Le stock baisse tout seul à chaque commande payée. Les photos et l’ajout d’un produit se font dans le code du site."
    >
      <AdminCard flush>
        <ProductsTable products={products} />
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Produits" />}>
      <Products />
    </Suspense>
  );
}
