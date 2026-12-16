import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/account/status-badge";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_INPUT } from "@/components/admin/admin-form-pieces";
import { listAllOrders } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { ORDER_FILTERS, orderFilterFrom } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

async function OrdersTable({ searchParams }: Pick<PageProps<"/admin/commandes">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const filter = orderFilterFrom(params.statut);
  const search = typeof params.q === "string" ? params.q : "";
  const orders = await listAllOrders(db, filter, search);

  return (
    <div className="space-y-6">
      <form className="flex flex-wrap items-end gap-3">
        <label className="block">
          Statut
          <select name="statut" defaultValue={filter.slug} className={ADMIN_INPUT}>
            {ORDER_FILTERS.map((option) => (
              <option key={option.slug} value={option.slug}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="block flex-1">
          Recherche (n°, e-mail, nom)
          <input name="q" defaultValue={search} maxLength={100} className={ADMIN_INPUT} />
        </label>
        <button type="submit" className="rounded-[3px] bg-mauve px-5 py-2 text-ivory">Filtrer</button>
        <a
          href={`${routes.adminOrdersExport}?statut=${filter.slug}`}
          className="rounded-[3px] border border-mauve/70 px-5 py-2 hover:bg-mauve hover:text-ivory"
        >
          Exporter (Excel)
        </a>
      </form>
      {orders.length === 0 ? (
        <p className="text-ink-soft">Aucune commande.</p>
      ) : (
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-ink-soft">
            <tr><th className="py-2">N°</th><th>Date</th><th>Client</th><th>Statut</th><th className="text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="py-3">
                  <Link href={routes.adminOrder(order.id)} className="text-mauve-deep underline-offset-4 hover:underline">
                    {order.number}
                  </Link>
                </td>
                <td>{formatDate(order.createdAt)}</td>
                <td>{order.customerName}<span className="block text-sm text-ink-soft">{order.email}</span></td>
                <td><StatusBadge status={order.status} /></td>
                <td className="text-right">{formatPrice(order.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/commandes">) {
  return (
    <section aria-labelledby="admin-orders">
      <h1 id="admin-orders" className="font-display text-4xl italic">Commandes</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <OrdersTable searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
