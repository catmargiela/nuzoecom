import Link from "next/link";
import { formatDate, formatPrice } from "@/lib/format";
import type { OrderWithItems } from "@/lib/orders/queries";
import { routes } from "@/lib/routes";
import { ACCOUNT_LINK, ACCOUNT_PANEL } from "./account-ui";
import { OrderItemPhoto } from "./order-item-photo";
import { StatusBadge } from "./status-badge";

const MAX_ORDERS = 3;

interface PastOrdersProps {
  /** Orders before the latest one, newest first. */
  orders: readonly OrderWithItems[];
}

/** The orders before the latest one, one line each. */
export function PastOrders({ orders }: PastOrdersProps) {
  if (orders.length === 0) return null;
  return (
    <section className={`p-5 sm:p-7 ${ACCOUNT_PANEL}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl italic">Commandes précédentes</h2>
        <Link href={routes.orders} className={`shrink-0 ${ACCOUNT_LINK}`}>
          Tout voir<span className="sr-only"> : mes commandes</span>
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {orders.slice(0, MAX_ORDERS).map((order) => {
          const [first] = order.items;
          return (
            <li key={order.id}>
              <Link href={routes.order(order.id)} className="flex items-center gap-4 py-3 transition-colors hover:text-mauve-deep">
                {first ? <OrderItemPhoto slug={first.productSlug} colorId={first.colorId} quantity={1} className="w-12 shrink-0" /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block">Commande n° {order.number}</span>
                  <span className="block text-sm text-ink-soft">{formatDate(order.createdAt)}</span>
                </span>
                <StatusBadge status={order.status} />
                <span className="hidden w-20 text-right tabular-nums sm:block">{formatPrice(order.totalCents)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
