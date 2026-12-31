import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { OrderDetailView } from "@/components/account/order-detail-view";
import { BackLink } from "@/components/ui/back-link";
import { requireAccount } from "@/lib/account/session";
import { getDb } from "@/lib/db/client";
import { getOpenReturnDeadline, getOrderDetail } from "@/lib/orders/queries";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Détail de la commande", robots: { index: false } };

type Props = PageProps<"/compte/commandes/[id]">;

async function OrderContent({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const account = await requireAccount(routes.order(id));
  const db = getDb();
  if (!db) {
    return (
      <>
        <AccountTitle>Ma commande</AccountTitle>
        <DatabaseUnavailable />
      </>
    );
  }
  const order = await getOrderDetail(db, account.email, id);
  if (!order) notFound();
  const returnDeadline = order.status === "delivered" ? await getOpenReturnDeadline(db, order.id) : null;
  return <OrderDetailView order={order} returnDeadline={returnDeadline} />;
}

export default function OrderPage({ params }: Props) {
  return (
    <>
      <BackLink href={routes.orders} className="mb-4">
        Mes commandes
      </BackLink>
      <Suspense fallback={<AccountSkeleton className="h-[32rem]" />}>
        <OrderContent params={params} />
      </Suspense>
    </>
  );
}
