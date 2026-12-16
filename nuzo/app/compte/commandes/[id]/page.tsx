import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReturnRequestForm } from "@/components/account/return-request-form";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { requireAccount } from "@/lib/account/session";
import { SHIPPING_COUNTRIES } from "@/lib/checkout/address";
import { COLORS } from "@/lib/catalog/colors";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { getOpenReturnDeadline, getOrderDetail, type OrderDetail } from "@/lib/orders/queries";
import { STATUS_LABELS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Détail de la commande", robots: { index: false } };

interface SectionProps {
  order: OrderDetail;
}

const countryName = (code: string): string => SHIPPING_COUNTRIES.find((c) => c.code === code)?.name ?? code;
const colorName = (id: string): string => Object.values(COLORS).find((color) => color.id === id)?.name ?? id;

function Items({ order }: SectionProps) {
  return (
    <section aria-labelledby="items-title">
      <h3 id="items-title" className="font-display text-2xl">Articles</h3>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4 py-3">
            <span>
              <Link href={routes.product(item.productSlug)} className="hover:text-mauve-deep">
                {item.name}
              </Link>
              <span className="block text-sm text-ink-soft">
                Coloris {colorName(item.colorId)} · Quantité {item.quantity}
              </span>
            </span>
            <span>{formatPrice(item.unitCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 text-ink-soft">
        <div className="flex justify-between"><dt>Sous-total</dt><dd>{formatPrice(order.subtotalCents)}</dd></div>
        <div className="flex justify-between"><dt>Livraison</dt><dd>{formatPrice(order.shippingCents)}</dd></div>
        <div className="flex justify-between font-display text-xl text-ink"><dt>Total TTC</dt><dd>{formatPrice(order.totalCents)}</dd></div>
      </dl>
    </section>
  );
}

function Delivery({ order }: SectionProps) {
  return (
    <section aria-labelledby="delivery-title">
      <h3 id="delivery-title" className="font-display text-2xl">Livraison</h3>
      <address className="mt-3 not-italic text-ink-soft">
        {order.customerName}
        <br />
        {order.shippingLine1}
        {order.shippingLine2 ? <><br />{order.shippingLine2}</> : null}
        <br />
        {order.shippingPostalCode} {order.shippingCity}, {countryName(order.shippingCountry)}
      </address>
      {order.trackingNumber ? (
        <p className="mt-3">
          Suivi {order.carrier ? `${order.carrier} ` : ""}: <span className="font-medium">{order.trackingNumber}</span>
        </p>
      ) : null}
    </section>
  );
}

function History({ order }: SectionProps) {
  return (
    <section aria-labelledby="history-title">
      <h3 id="history-title" className="font-display text-2xl">Suivi</h3>
      <ol className="mt-3 space-y-2 border-l border-line pl-5">
        {order.events.map((event) => (
          <li key={event.id}>
            <span className="font-medium">{STATUS_LABELS[event.status]}</span>
            <span className="text-ink-soft"> · {formatDate(event.createdAt)}</span>
            {event.note ? <p className="text-sm text-ink-soft">{event.note}</p> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/compte/commandes/[id]">, "params">) {
  const { id } = await params;
  const account = await requireAccount(routes.order(id));
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const order = await getOrderDetail(db, account.email, id);
  if (!order) notFound();
  const returnDeadline = order.status === "delivered" ? await getOpenReturnDeadline(db, order.id) : null;

  return (
    <article className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h2 className="font-display text-4xl italic">Commande n° {order.number}</h2>
          <p className="mt-1 text-ink-soft">Passée le {formatDate(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </header>
      {returnDeadline ? <ReturnRequestForm orderId={order.id} deadline={formatDate(returnDeadline)} /> : null}
      <Items order={order} />
      <div className="grid gap-10 sm:grid-cols-2">
        <Delivery order={order} />
        <History order={order} />
      </div>
      <p className="text-ink-soft">
        Une question sur cette commande ?{" "}
        <Link href={`${routes.contact}?commande=${order.number}`} className="text-mauve-deep underline-offset-4 hover:underline">
          Écrivez-nous
        </Link>
        .
      </p>
    </article>
  );
}

export default function OrderPage({ params }: PageProps<"/compte/commandes/[id]">) {
  return (
    <>
      <Link href={routes.orders} className="text-ink-soft hover:text-mauve-deep">
        ← Mes commandes
      </Link>
      <div className="mt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
          <OrderContent params={params} />
        </Suspense>
      </div>
    </>
  );
}
