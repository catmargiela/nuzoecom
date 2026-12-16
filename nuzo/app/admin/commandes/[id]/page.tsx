import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { StatusBadge } from "@/components/account/status-badge";
import { AdminNoteForm } from "@/components/admin/admin-note-form";
import { StatusForm } from "@/components/admin/status-form";
import { getAdminOrder, type AdminOrder } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { COLORS } from "@/lib/catalog/colors";
import { getDb } from "@/lib/db/client";
import { formatDate, formatPrice } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

const colorName = (id: string): string => Object.values(COLORS).find((color) => color.id === id)?.name ?? id;

interface OrderPanelProps {
  order: AdminOrder;
}

function CustomerPanel({ order }: OrderPanelProps) {
  return (
    <section aria-labelledby="customer" className="space-y-1">
      <h2 id="customer" className="font-display text-2xl">Client et livraison</h2>
      <p>{order.customerName}</p>
      <p className="text-ink-soft">{order.email}{order.phone ? ` · ${order.phone}` : ""}</p>
      <p className="text-ink-soft">
        {order.shippingLine1}{order.shippingLine2 ? `, ${order.shippingLine2}` : ""}, {order.shippingPostalCode} {order.shippingCity}, {order.shippingCountry}
      </p>
      <p className="text-sm text-ink-soft">Compte : {order.accountEmail ?? "commande invitée"}</p>
      <p className="text-sm text-ink-soft">Paiement Stripe : {order.stripePaymentIntentId ?? order.stripeSessionId}</p>
    </section>
  );
}

function ItemsPanel({ order }: OrderPanelProps) {
  return (
    <section aria-labelledby="items">
      <h2 id="items" className="font-display text-2xl">Articles</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4 py-2">
            <span>{item.name} <span className="text-ink-soft">· {colorName(item.colorId)} × {item.quantity}</span></span>
            <span>{formatPrice(item.unitCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-right">Livraison {formatPrice(order.shippingCents)} · <strong>Total {formatPrice(order.totalCents)}</strong></p>
    </section>
  );
}

async function AdminOrderContent({ params }: Pick<PageProps<"/admin/commandes/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const order = await getAdminOrder(db, id);
  if (!order) notFound();
  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center gap-4">
        <h1 className="font-display text-4xl italic">Commande n° {order.number}</h1>
        <StatusBadge status={order.status} />
        <span className="text-ink-soft">du {formatDate(order.createdAt)}</span>
      </header>
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-10">
          <CustomerPanel order={order} />
          <ItemsPanel order={order} />
        </div>
        <div className="space-y-10">
          <section aria-labelledby="move">
            <h2 id="move" className="font-display text-2xl">Faire avancer la commande</h2>
            <div className="mt-3">
              <StatusForm key={order.status} orderId={order.id} current={order.status} carrier={order.carrier} tracking={order.trackingNumber} />
            </div>
            <p className="mt-3 text-sm text-ink-soft">Pour un remboursement, faites-le d’abord dans le tableau de bord Stripe, puis passez la commande en « Remboursée ».</p>
          </section>
          <section aria-labelledby="note">
            <h2 id="note" className="font-display text-2xl">Note interne</h2>
            <div className="mt-3">
              <AdminNoteForm orderId={order.id} note={order.adminNote} />
            </div>
          </section>
          <section aria-labelledby="events">
            <h2 id="events" className="font-display text-2xl">Historique</h2>
            <ol className="mt-2 space-y-1 border-l border-line pl-4">
              {order.events.map((event) => (
                <li key={event.id}>
                  {STATUS_LABELS[event.status]} <span className="text-ink-soft">· {formatDate(event.createdAt)}</span>
                  {event.note ? <span className="block text-sm text-ink-soft">{event.note}</span> : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrderPage({ params }: PageProps<"/admin/commandes/[id]">) {
  return (
    <>
      <Link href={routes.adminOrders} className="text-ink-soft hover:text-mauve-deep">← Commandes</Link>
      <div className="mt-6">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[4px] bg-shell/60" />}>
          <AdminOrderContent params={params} />
        </Suspense>
      </div>
    </>
  );
}
