import Link from "next/link";
import type { listCustomers } from "@/lib/admin/customers";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ADMIN_TABLE, AdminBadge } from "./admin-ui";

type CustomerRow = Awaited<ReturnType<typeof listCustomers>>[number];

interface CustomersTableProps {
  customers: readonly CustomerRow[];
}

export function CustomersTable({ customers }: CustomersTableProps) {
  return (
    <table className={ADMIN_TABLE.table}>
      <thead className={ADMIN_TABLE.head}>
        <tr>
          <th>Client</th>
          <th className="max-md:hidden">Inscrit le</th>
          <th className="max-md:hidden">Dernière activité</th>
          <th className="text-right! max-sm:hidden">Commandes</th>
          <th className="text-right!">Dépensé</th>
        </tr>
      </thead>
      <tbody className={ADMIN_TABLE.body}>
        {customers.map((customer) => (
          <tr key={customer.email} className={ADMIN_TABLE.row}>
            <td className={`${ADMIN_TABLE.linkCell} [overflow-wrap:anywhere]`}>
              <Link href={routes.adminCustomer(customer.email)} className={ADMIN_TABLE.rowLink}>{customer.email}</Link>
              {customer.openReturns > 0 ? (
                <span className="mt-1 block"><AdminBadge tone="warning">{customer.openReturns} retour{customer.openReturns > 1 ? "s" : ""} en cours</AdminBadge></span>
              ) : null}
            </td>
            <td className="whitespace-nowrap text-ink-soft max-md:hidden">{formatDate(customer.firstSeen)}</td>
            <td className="whitespace-nowrap text-ink-soft max-md:hidden">{formatDate(customer.lastSeen)}</td>
            <td className="text-right tabular-nums max-sm:hidden">{customer.orderCount}</td>
            <td className="text-right whitespace-nowrap tabular-nums">{formatPrice(customer.spentCents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
