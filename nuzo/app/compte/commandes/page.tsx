import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccountNotice, DatabaseUnavailable } from "@/components/account/account-notice";
import { ACCOUNT_LINK, AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { OrderCard } from "@/components/account/order-card";
import { ButtonLink } from "@/components/ui/button";
import { requireAccount } from "@/lib/account/session";
import { getDb } from "@/lib/db/client";
import { listOrders } from "@/lib/orders/queries";
import { ORDER_FILTERS, orderFilterFrom, type OrderFilter } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes commandes", robots: { index: false } };

interface FilterTabsProps {
  current: OrderFilter;
}

function FilterTabs({ current }: FilterTabsProps) {
  return (
    <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {ORDER_FILTERS.map((filter) => (
        <li key={filter.slug} className="shrink-0">
          <Link
            href={filter.slug === "toutes" ? routes.orders : `${routes.orders}?statut=${filter.slug}`}
            aria-current={filter.slug === current.slug ? "page" : undefined}
            className="block rounded-full border border-line bg-ivory px-4 py-1.5 text-[0.95rem] transition-colors hover:border-mauve aria-[current=page]:border-mauve aria-[current=page]:bg-mauve aria-[current=page]:text-ivory"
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
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} headingLevel="h2" />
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
    <>
      <AccountTitle
        actions={
          <Link href={routes.notifications} className={ACCOUNT_LINK}>
            Mes notifications
          </Link>
        }
      >
        Mes commandes
      </AccountTitle>
      <Suspense fallback={<AccountSkeleton />}>
        <OrdersList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
