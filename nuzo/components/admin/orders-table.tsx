import Link from "next/link";
import type { listAllOrders } from "@/lib/admin/queries";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ADMIN_TABLE, OrderBadge } from "./admin-ui";

type ListedOrder = Awaited<ReturnType<typeof listAllOrders>>[number];
/** Without the customer (on the customer's own page), that column is left out. */
type OrderRow = Omit<ListedOrder, "customerName" | "email"> & Partial<Pick<ListedOrder, "customerName" | "email">>;

interface OrdersTableProps {
  orders: readonly OrderRow[];
}

/** On phones the date and status go under the number, and the e-mail is left to the order page. */
export function OrdersTable({ orders }: OrdersTableProps) {
  const withCustomer = orders.some((order) => order.customerName !== undefined);
  return (
    <table className={ADMIN_TABLE.table}>
      <thead className={ADMIN_TABLE.head}>
        <tr>
          <th>Commande</th>
          <th className="max-sm:hidden">Date</th>
          {withCustomer ? <th>Client</th> : null}
          <th className="max-sm:hidden">Statut</th>
          <th className="text-right!">Total</th>
        </tr>
      </thead>
      <tbody className={ADMIN_TABLE.body}>
        {orders.map((order) => (
          <tr key={order.id} className={ADMIN_TABLE.row}>
            <td className={`${ADMIN_TABLE.linkCell} whitespace-nowrap`}>
              <Link href={routes.adminOrder(order.id)} className={ADMIN_TABLE.rowLink}>#{order.number}</Link>
              <span className="block text-xs text-ink-soft sm:hidden">{formatDate(order.createdAt)}</span>
              <span className="mt-1 block sm:hidden"><OrderBadge status={order.status} /></span>
            </td>
            <td className="whitespace-nowrap text-ink-soft max-sm:hidden">{formatDate(order.createdAt)}</td>
            {withCustomer ? (
              <td>
                {order.customerName}
                <span className="block text-xs text-ink-soft max-sm:hidden">{order.email}</span>
              </td>
            ) : null}
            <td className="max-sm:hidden"><OrderBadge status={order.status} /></td>
            <td className="text-right whitespace-nowrap tabular-nums">{formatPrice(order.totalCents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
