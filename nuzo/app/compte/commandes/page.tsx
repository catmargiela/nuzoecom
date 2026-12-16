import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccountNotice, DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { ButtonLink } from "@/components/ui/button";
import { requireAccount } from "@/lib/account/session";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { listOrders } from "@/lib/orders/queries";
import { ORDER_FILTERS, orderFilterFrom, type OrderFilter } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes commandes", robots: { index: false } };

interface FilterTabsProps {
  current: OrderFilter;
}

function FilterTabs({ current }: FilterTabsProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {ORDER_FILTERS.map((filter) => (
        <li key={filter.slug}>
          <Link
            href={filter.slug === "toutes" ? routes.orders : `${routes.orders}?statut=${filter.slug}`}
            aria-current={filter.slug === current.slug ? "page" : undefined}
            className="block rounded-full border border-line px-4 py-1.5 text-[0.95rem] transition-colors hover:border-mauve aria-[current=page]:border-mauve aria-[current=page]:bg-mauve aria-[current=page]:text-ivory"
          >
            {filter.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function OrdersList({ searchParams }: Pick<PageProps<"/compte/commandes">, "searchParams">) {
  const filter = orderFilterFrom((await searchParams).statut);
  const account = await requireAccount(routes.orders);
  const db = getDb();

  let content: ReactNode;
  if (!db) {
    content = <DatabaseUnavailable />;
  } else {
    const orders = await listOrders(db, account.email, filter);
    content =
      orders.length === 0 ? (
        <AccountNotice title="Aucune commande ici pour le moment.">
          <ButtonLink href={routes.shop} className="mt-3">
            Découvrir la boutique
          </ButtonLink>
        </AccountNotice>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={routes.order(order.id)}
                className="flex flex-wrap items-center justify-between gap-3 py-5 transition-colors hover:text-mauve-deep"
              >
                <span>
                  <span className="font-display text-2xl">Commande n° {order.number}</span>
                  <span className="block text-ink-soft">du {formatDate(order.createdAt)}</span>
                </span>
                <span className="flex items-center gap-4">
                  <StatusBadge status={order.status} />
                  <span className="font-display text-xl">{formatPrice(order.totalCents)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      );
  }

  return (
    <div className="space-y-8">
      <FilterTabs current={filter} />
      {content}
    </div>
  );
}

export default function OrdersPage({ searchParams }: PageProps<"/compte/commandes">) {
  return (
    <section aria-labelledby="orders-title">
      <h2 id="orders-title" className="font-display text-4xl italic">
        Mes commandes
      </h2>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <OrdersList searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}
