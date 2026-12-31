import Link from "next/link";
import { formatDate, formatPrice, pluralize } from "@/lib/format";
import type { OrderWithItems } from "@/lib/orders/queries";
import { routes } from "@/lib/routes";
import { buttonClasses } from "../ui/button";
import { OrderItemPhoto } from "./order-item-photo";
import { OrderProgress } from "./order-progress";
import { ReorderButton } from "./reorder-button";
import { StatusBadge } from "./status-badge";

/** Photos shown before "+2". */
const MAX_PHOTOS = 3;
const BUTTON_SIZE = "flex-1 px-4! py-2.5!";

interface OrderCardProps {
  order: OrderWithItems;
  headingLevel: "h2" | "h3";
  /** Shows the delivery steps (latest order on the account home). */
  withProgress?: boolean;
}

export function OrderCard({ order, headingLevel: Heading, withProgress = false }: OrderCardProps) {
  const units = order.items.reduce((total, item) => total + item.quantity, 0);
  const hidden = order.items.length - MAX_PHOTOS;
  return (
    <article className="flex h-full flex-col rounded-[6px] border border-line bg-ivory p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading className="font-display text-2xl leading-tight">
            <Link href={routes.order(order.id)} className="hover:text-mauve-deep">
              Commande n° {order.number}
            </Link>
          </Heading>
          <p className="text-ink-soft">{formatDate(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="mt-5 flex items-center gap-3 sm:gap-4">
        {order.items.slice(0, MAX_PHOTOS).map((item) => (
          <OrderItemPhoto key={item.id} slug={item.productSlug} colorId={item.colorId} quantity={item.quantity} />
        ))}
        {hidden > 0 ? <span className="text-ink-soft">+{hidden}</span> : null}
      </div>
      <p className="mt-3 text-ink-soft">{order.items.map((item) => item.name).join(", ")}</p>
      {withProgress ? (
        <div className="mt-5">
          <OrderProgress status={order.status} />
        </div>
      ) : null}
      <div className="mt-auto pt-5">
        <p className="flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-ink-soft">{pluralize(units, "article")}</span>
          <span className="font-display text-2xl">{formatPrice(order.totalCents)}</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={routes.order(order.id)} className={buttonClasses("primary", BUTTON_SIZE)}>
            Voir<span className="sr-only"> la commande n° {order.number}</span>
          </Link>
          <ReorderButton items={order.items} orderNumber={order.number} className={BUTTON_SIZE} />
        </div>
      </div>
    </article>
  );
}
