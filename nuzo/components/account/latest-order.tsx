import Link from "next/link";
import { formatDate, formatPrice } from "@/lib/format";
import type { OrderDetail } from "@/lib/orders/queries";
import { isOnDeliveryPath, STATUS_NOTIFICATIONS } from "@/lib/orders/status";
import { splitItemName } from "@/lib/orders/item-name";
import { routes } from "@/lib/routes";
import { buttonClasses, ButtonLink } from "../ui/button";
import { ACCOUNT_LINK, ACCOUNT_PANEL } from "./account-ui";
import { OrderItemPhoto } from "./order-item-photo";
import { OrderSteps } from "./order-progress";
import { ReorderButton } from "./reorder-button";
import { StatusBadge } from "./status-badge";

const BUTTON_SIZE = "flex-1 whitespace-nowrap px-5! py-2.5!";

interface OrderedProductProps {
  item: OrderDetail["items"][number];
  isOnSale: boolean;
}

function OrderedProduct({ item, isOnSale }: OrderedProductProps) {
  const { product: name, choice } = splitItemName(item.name);
  return (
    <li className="flex items-center gap-4 py-3">
      <OrderItemPhoto slug={item.productSlug} colorId={item.colorId} quantity={item.quantity} className="w-16 shrink-0 sm:w-20" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl leading-tight">
          {isOnSale ? (
            <Link href={routes.product(item.productSlug)} className="hover:text-mauve-deep">
              {name}
            </Link>
          ) : (
            name
          )}
        </span>
        <span className="block text-ink-soft">
          {[choice, `Quantité ${item.quantity}`].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="shrink-0 tabular-nums">{formatPrice(item.unitCents * item.quantity)}</span>
    </li>
  );
}

interface LatestOrderProps {
  order: OrderDetail;
  /** Slugs of the products whose page can be opened. */
  onSale: ReadonlySet<string>;
}

/** Latest order on the account home: where it stands, its products, and what can be done with it. */
export function LatestOrder({ order, onSale }: LatestOrderProps) {
  const lastEvent = order.events.at(-1);
  return (
    <section className={`p-5 sm:p-7 ${ACCOUNT_PANEL}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl italic">Ma dernière commande</h2>
          <p className="text-ink-soft">
            N° {order.number}, passée le {formatDate(order.createdAt)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="mt-5 rounded-[14px] bg-blush/60 px-4 py-5 sm:px-6">
        <p>
          {STATUS_NOTIFICATIONS[order.status]}
          {lastEvent ? <span className="text-ink-soft"> Mis à jour le {formatDate(lastEvent.createdAt)}.</span> : null}
        </p>
        {isOnDeliveryPath(order.status) ? (
          <div className="mt-5">
            <OrderSteps status={order.status} />
          </div>
        ) : null}
        {order.trackingNumber ? (
          <p className="mt-5 border-t border-line pt-4">
            <span className="text-ink-soft">Numéro de suivi{order.carrier ? ` ${order.carrier}` : ""} : </span>
            <span className="break-all select-all">{order.trackingNumber}</span>
          </p>
        ) : null}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {order.items.map((item) => (
          <OrderedProduct key={item.id} item={item} isOnSale={onSale.has(item.productSlug)} />
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <span className="text-ink-soft">
          Total{order.shippingCents > 0 ? `, dont ${formatPrice(order.shippingCents)} de livraison` : ", livraison offerte"}
          {order.discountCents > 0 ? `, réduction de ${formatPrice(order.discountCents)} déduite` : ""}
        </span>
        <span className="shrink-0 font-display text-2xl">{formatPrice(order.totalCents)}</span>
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={routes.order(order.id)} className={buttonClasses("primary", BUTTON_SIZE)}>
          Voir le détail<span className="sr-only"> de la commande n° {order.number}</span>
        </Link>
        <ReorderButton items={order.items} orderNumber={order.number} className={BUTTON_SIZE} />
      </div>
      <p className="mt-4 text-center text-ink-soft">
        Un souci avec cette commande ?{" "}
        <Link href={`${routes.contact}?commande=${order.number}`} className={ACCOUNT_LINK}>
          Écrivez-nous
        </Link>
      </p>
    </section>
  );
}

/** Takes the place of the latest order until there is one. */
export function FirstOrder() {
  return (
    <section className={`px-5 py-8 text-center sm:p-9 ${ACCOUNT_PANEL}`}>
      <h2 className="font-display text-2xl italic">Vous n’avez pas encore de commande</h2>
      <p className="mt-2 text-ink-soft">Son suivi étape par étape s’affichera ici, avec vos articles et vos retours.</p>
      <ButtonLink href={routes.shop} className="mt-5">
        Découvrir la boutique
      </ButtonLink>
    </section>
  );
}
