import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ADMIN_INPUT } from "@/components/admin/admin-form-pieces";
import { listCustomers } from "@/lib/admin/customers";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

async function CustomersTable({ searchParams }: Pick<PageProps<"/admin/clients">, "searchParams">) {
  const params = await searchParams;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const search = typeof params.q === "string" ? params.q : "";
  const customers = await listCustomers(db, search);

  return (
    <div className="space-y-6">
      <form className="flex items-end gap-3">
        <label className="block flex-1">
          Rechercher un e-mail
          <input name="q" defaultValue={search} maxLength={100} className={ADMIN_INPUT} />
        </label>
        <button type="submit" className="rounded-[3px] bg-mauve px-5 py-2 text-ivory">Chercher</button>
      </form>
      <p className="text-ink-soft">{customers.length} client{customers.length > 1 ? "s" : ""}</p>
      {customers.length === 0 ? null : (
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-ink-soft">
            <tr>
              <th className="py-2">Client</th><th>Inscrit le</th><th>Dernière activité</th>
              <th className="text-right">Commandes</th><th className="text-right">Dépensé</th><th className="text-right">Retours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {customers.map((customer) => (
              <tr key={customer.email}>
                <td className="py-3">
                  <Link href={routes.adminCustomer(customer.email)} className="text-mauve-deep underline-offset-4 hover:underline">
                    {customer.email}
                  </Link>
                </td>
                <td>{formatDate(customer.firstSeen)}</td>
                <td>{formatDate(customer.lastSeen)}</td>
                <td className="text-right">{customer.orderCount}</td>
                <td className="text-right">{formatPrice(customer.spentCents)}</td>
                <td className="text-right">{customer.openReturns > 0 ? <strong>{customer.openReturns} en cours</strong> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AdminCustomersPage({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <section aria-labelledby="customers">
      <h1 id="customers" className="font-display text-4xl italic">Clients</h1>
      <div className="mt-6">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <CustomersTable searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
