import Link from "next/link";
import type { AdminOrder } from "@/lib/admin/queries";
import { COLORS } from "@/lib/catalog/colors";
import { formatDate, formatPrice } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";
import { AdminNoteForm } from "./admin-note-form";
import { CopyButton } from "./copy-button";
import { ADMIN_LINK, AdminCard, AdminPage, OrderBadge } from "./admin-ui";
import { StatusForm } from "./status-form";

const colorName = (id: string): string => Object.values(COLORS).find((color) => color.id === id)?.name ?? id;

interface OrderViewProps {
  order: AdminOrder;
}

function ItemsCard({ order }: OrderViewProps) {
  return (
    <AdminCard title="Articles" flush>
      <ul className="divide-y divide-[#ebebeb] border-t border-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-4 px-4 py-3">
            <span>
              <span className="font-semibold">{item.name}</span>
              <span className="block text-ink-soft">{colorName(item.colorId)}</span>
            </span>
            <span className="flex gap-4 whitespace-nowrap tabular-nums">
              <span className="text-ink-soft">{formatPrice(item.unitCents)} × {item.quantity}</span>
              <span>{formatPrice(item.unitCents * item.quantity)}</span>
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line px-4 py-3 tabular-nums">
        <dt>Livraison</dt>
        <dd className="text-right">{formatPrice(order.shippingCents)}</dd>
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold">{formatPrice(order.totalCents)}</dd>
      </dl>
    </AdminCard>
  );
}

function HistoryCard({ order }: OrderViewProps) {
  return (
    <AdminCard title="Historique">
      <ol className="ml-1 space-y-3 border-l-2 border-line pl-4">
        {order.events.map((event) => (
          <li key={event.id} className="relative before:absolute before:top-1.5 before:-left-[1.31rem] before:size-2 before:rounded-full before:bg-[#8a8a8a]">
            <span className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{STATUS_LABELS[event.status]}</span>
              <span className="text-ink-soft">{formatDate(event.createdAt)}</span>
            </span>
            {event.note ? <span className="block text-ink-soft">{event.note}</span> : null}
          </li>
        ))}
      </ol>
    </AdminCard>
  );
}

function CustomerCard({ order }: OrderViewProps) {
  const address = [
    order.customerName,
    order.shippingLine1,
    order.shippingLine2,
    `${order.shippingPostalCode} ${order.shippingCity}`,
    order.shippingCountry,
  ].filter(Boolean).join("\n");
  return (
    <AdminCard title="Client">
      <div className="space-y-4 [overflow-wrap:anywhere]">
        <div>
          <p>{order.customerName}</p>
          <p className="text-ink-soft">
            {order.accountEmail ? (
              <>Compte : <Link href={routes.adminCustomer(order.accountEmail)} className={ADMIN_LINK}>{order.accountEmail}</Link></>
            ) : (
              "Commande invitée"
            )}
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Coordonnées</h3>
          <p><a href={`mailto:${order.email}`} className={ADMIN_LINK}>{order.email}</a></p>
          {order.phone ? <p><a href={`tel:${order.phone}`} className={ADMIN_LINK}>{order.phone}</a></p> : null}
        </div>
        <div>
          <div className="flex justify-between gap-3">
            <h3 className="font-semibold">Adresse de livraison</h3>
            <CopyButton text={address} what="l’adresse de livraison" />
          </div>
          <address className="not-italic">
            {order.shippingLine1}<br />
            {order.shippingLine2 ? <>{order.shippingLine2}<br /></> : null}
            {order.shippingPostalCode} {order.shippingCity}<br />
            {order.shippingCountry}
          </address>
        </div>
        <div>
          <h3 className="font-semibold">Paiement Stripe</h3>
          <p className="text-xs text-ink-soft">{order.stripePaymentIntentId ?? order.stripeSessionId}</p>
        </div>
      </div>
    </AdminCard>
  );
}

export function OrderView({ order }: OrderViewProps) {
  return (
    <AdminPage
      narrow
      title={`Commande #${order.number}`}
      badge={<OrderBadge status={order.status} />}
      subtitle={formatDate(order.createdAt)}
      back={{ href: routes.adminOrders, label: "Commandes" }}
    >
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <ItemsCard order={order} />
          <AdminCard title="Faire avancer la commande">
            <StatusForm key={order.status} orderId={order.id} current={order.status} carrier={order.carrier} tracking={order.trackingNumber} />
            <p className="mt-3 text-xs text-ink-soft">
              Pour un remboursement, faites-le d’abord dans le tableau de bord Stripe, puis passez la commande en « Remboursée ».
            </p>
          </AdminCard>
          <HistoryCard order={order} />
        </div>
        <div className="space-y-4">
          <AdminCard title="Note interne">
            <AdminNoteForm orderId={order.id} note={order.adminNote} />
          </AdminCard>
          <CustomerCard order={order} />
        </div>
      </div>
    </AdminPage>
  );
}
