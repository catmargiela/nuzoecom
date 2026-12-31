import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_INPUT } from "@/components/admin/admin-form-pieces";
import { adminButton, AdminCard, AdminEmpty, AdminPage, AdminSkeleton, AdminTabs } from "@/components/admin/admin-ui";
import { OrdersTable } from "@/components/admin/orders-table";
import { listAllOrders, MAX_ORDERS } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { ORDER_FILTERS, orderFilterFrom, type OrderFilterSlug } from "@/lib/orders/status";
import { routes } from "@/lib/routes";
import { pluralize } from "@/lib/format";

function filterHref(slug: OrderFilterSlug, search: string): string {
  const query = new URLSearchParams({ statut: slug, ...(search ? { q: search } : {}) });
  return `${routes.adminOrders}?${query}`;
}

async function Orders({ searchParams }: Pick<PageProps<"/admin/commandes">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const filter = orderFilterFrom(params.statut);
  const search = typeof params.q === "string" ? params.q : "";
  const orders = await listAllOrders(db, filter, search);

  return (
    <AdminPage
      title="Commandes"
      subtitle={orders.length === MAX_ORDERS ? `Les ${MAX_ORDERS} plus récentes` : pluralize(orders.length, "commande")}
      actions={
        <a href={`${routes.adminOrdersExport}?statut=${filter.slug}`} className={adminButton("secondary")}>
          Exporter (Excel)
        </a>
      }
    >
      <AdminCard flush>
        <AdminTabs
          label="Filtrer par statut"
          tabs={ORDER_FILTERS.map((option) => ({
            label: option.label,
            href: filterHref(option.slug, search),
            current: option.slug === filter.slug,
          }))}
        />
        <form className="flex gap-2 border-b border-line p-2">
          <input type="hidden" name="statut" value={filter.slug} />
          <input
            key={search}
            type="search"
            name="q"
            defaultValue={search}
            maxLength={100}
            aria-label="Rechercher par numéro, e-mail ou nom"
            placeholder="Numéro, e-mail ou nom"
            className={ADMIN_INPUT}
          />
          <button type="submit" className={adminButton("secondary")}>Rechercher</button>
          {search ? <Link href={filterHref(filter.slug, "")} className={adminButton("secondary")}>Effacer</Link> : null}
        </form>
        {orders.length === 0 ? (
          <AdminEmpty title="Aucune commande">
            {search ? "Essayez un autre numéro, e-mail ou nom." : "Les commandes de ce statut apparaîtront ici."}
          </AdminEmpty>
        ) : (
          <OrdersTable orders={orders} />
        )}
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/commandes">) {
  return (
    <Suspense fallback={<AdminSkeleton title="Commandes" />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}
