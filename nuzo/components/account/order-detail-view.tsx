import Link from "next/link";
import { SHIPPING_COUNTRIES } from "@/lib/checkout/address";
import { formatDate, formatPrice } from "@/lib/format";
import { splitItemName } from "@/lib/orders/item-name";
import type { OrderDetail } from "@/lib/orders/queries";
import { STATUS_LABELS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";
import { ACCOUNT_LINK, AccountCard, AccountTitle } from "./account-ui";
import { OrderItemPhoto } from "./order-item-photo";
import { OrderProgress } from "./order-progress";
import { ReorderButton } from "./reorder-button";
import { ReturnRequestForm } from "./return-request-form";
import { StatusBadge } from "./status-badge";

const countryName = (code: string): string => SHIPPING_COUNTRIES.find((c) => c.code === code)?.name ?? code;

interface SectionProps {
  order: OrderDetail;
}

function Tracking({ order }: SectionProps) {
  return (
    <AccountCard title="Suivi">
      <OrderProgress status={order.status} />
      {order.trackingNumber ? (
        <p className="mt-5 rounded-[4px] bg-blush px-4 py-3">
          <span className="text-ink-soft">Numéro de suivi{order.carrier ? ` ${order.carrier}` : ""} : </span>
          <span className="break-all">{order.trackingNumber}</span>
        </p>
      ) : null}
      <h3 className="mt-6 text-ink-soft">Historique</h3>
      <ol className="mt-3 space-y-3">
        {order.events.toReversed().map((event) => (
          <li key={event.id} className="border-l-2 border-line pl-4">
            {STATUS_LABELS[event.status]}
            <span className="text-ink-soft"> · {formatDate(event.createdAt)}</span>
            {event.note ? <p className="text-sm text-ink-soft">{event.note}</p> : null}
          </li>
        ))}
      </ol>
    </AccountCard>
  );
}

function Summary({ order }: SectionProps) {
  return (
    <AccountCard title="Récapitulatif">
      <ul className="space-y-4">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-4">
            <OrderItemPhoto slug={item.productSlug} colorId={item.colorId} quantity={item.quantity} className="w-16 shrink-0" />
            <span className="min-w-0 flex-1 leading-snug">
              <Link href={routes.product(item.productSlug)} className="hover:text-mauve-deep">
                {splitItemName(item.name).product}
              </Link>
              <span className="block text-sm text-ink-soft">
                {[splitItemName(item.name).choice, `Quantité ${item.quantity}`].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="tabular-nums">{formatPrice(item.unitCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-1.5 border-t border-line pt-4">
        <div className="flex justify-between text-ink-soft">
          <dt>Sous-total</dt>
          <dd>{formatPrice(order.subtotalCents)}</dd>
        </div>
        {order.discountCode ? (
          <div className="flex justify-between gap-4 text-ink-soft">
            <dt className="wrap-anywhere">Code {order.discountCode}</dt>
            <dd>{order.discountCents > 0 ? `− ${formatPrice(order.discountCents)}` : "Livraison offerte"}</dd>
          </div>
        ) : null}
        <div className="flex justify-between text-ink-soft">
          <dt>Livraison</dt>
          <dd>{order.shippingCents === 0 ? "Offerte" : formatPrice(order.shippingCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-2 font-display text-2xl">
          <dt>Total TTC</dt>
          <dd>{formatPrice(order.totalCents)}</dd>
        </div>
      </dl>
    </AccountCard>
  );
}

function Delivery({ order }: SectionProps) {
  return (
    <AccountCard title="Adresse de livraison">
      <address className="not-italic text-ink-soft">
        {order.customerName}
        <br />
        {order.shippingLine1}
        {order.shippingLine2 ? (
          <>
            <br />
            {order.shippingLine2}
          </>
        ) : null}
        <br />
        {order.shippingPostalCode} {order.shippingCity}, {countryName(order.shippingCountry)}
      </address>
    </AccountCard>
  );
}

interface OrderDetailViewProps extends SectionProps {
  /** Last day to ask for a return, or null when it is not possible. */
  returnDeadline: Date | null;
}

/** One order: tracking on the left, what was bought on the right. */
export function OrderDetailView({ order, returnDeadline }: OrderDetailViewProps) {
  return (
    <article>
      <AccountTitle
        lead={
          <span className="flex flex-wrap items-center gap-3">
            Passée le {formatDate(order.createdAt)} <StatusBadge status={order.status} />
          </span>
        }
        actions={<ReorderButton items={order.items} orderNumber={order.number} />}
      >
        Commande n° {order.number}
      </AccountTitle>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Tracking order={order} />
          {returnDeadline ? (
            <div id="retour" className="scroll-mt-44">
              <ReturnRequestForm orderId={order.id} deadline={formatDate(returnDeadline)} />
            </div>
          ) : null}
        </div>
        <div className="space-y-6">
          <Summary order={order} />
          <Delivery order={order} />
          <AccountCard title="Besoin d’aide ?">
            <p className="text-ink-soft">
              Une question sur cette commande ?{" "}
              <Link href={`${routes.contact}?commande=${order.number}`} className={ACCOUNT_LINK}>
                Écrivez-nous
              </Link>
              .
            </p>
          </AccountCard>
        </div>
      </div>
    </article>
  );
}
