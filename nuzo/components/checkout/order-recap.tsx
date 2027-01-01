import type { ReactNode } from "react";
import type { CartSummary } from "@/lib/cart/cart-lines";
import type { Totals } from "@/lib/checkout/totals";
import { formatPrice } from "@/lib/format";
import { useShopSettings } from "../settings-provider";
import { ProductPhoto } from "../product/product-photo";

interface OrderRecapProps {
  cart: CartSummary;
  totals: Totals;
  /** Reopens the cart drawer so quantities can still be changed. */
  onEditCart: () => void;
  /** The discount code, between the lines and the totals. */
  children: ReactNode;
}

/** Summary of the order: lines, discount, shipping and total, as Stripe will charge them. */
export function OrderRecap({ cart, totals, onEditCart, children }: OrderRecapProps) {
  const { deliveryDays } = useShopSettings();

  return (
    <section aria-labelledby="recap-title" className="rounded-[4px] bg-blush/70 p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="recap-title" className="font-display text-[1.9rem] leading-none">
          Votre commande
        </h2>
        <button
          type="button"
          onClick={onEditCart}
          aria-label="Modifier mon panier"
          className="text-sm text-ink-soft underline underline-offset-4 transition-colors hover:text-ink"
        >
          Modifier
        </button>
      </div>

      <ul className="mt-5 divide-y divide-line">
        {cart.items.map((item) => (
          <li key={`${item.slug}-${item.colorId}`} className="flex items-center gap-4 py-4">
            <span className="relative size-20 shrink-0 overflow-hidden rounded-[3px] bg-shell">
              <ProductPhoto src={item.choice.images[0]} alt="" sizes="80px" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl leading-tight">{item.product.name}</p>
              <p className="text-sm text-ink-soft">
                {item.choice.name ? `${item.product.choiceLabel} : ${item.choice.name} · ` : ""}Quantité : {item.quantity}
              </p>
            </div>
            <p className="shrink-0 tabular-nums">{formatPrice(item.lineTotalCents)}</p>
          </li>
        ))}
      </ul>

      {children}
      <dl className="space-y-1.5 border-t border-line pt-4">
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Sous-total</dt>
          <dd className="tabular-nums">{formatPrice(totals.subtotalCents)}</dd>
        </div>
        {totals.discountCents > 0 ? (
          <div className="flex items-baseline justify-between">
            <dt className="text-ink-soft">Réduction</dt>
            <dd className="tabular-nums">− {formatPrice(totals.discountCents)}</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">
            Livraison suivie{" "}
            <span className="text-sm">
              ({deliveryDays.min} à {deliveryDays.max} jours ouvrés)
            </span>
          </dt>
          <dd className="tabular-nums">{totals.shippingCents === 0 ? "Offerte" : formatPrice(totals.shippingCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1.5">
          <dt className="text-lg">Total TTC</dt>
          <dd aria-live="polite" className="font-display text-2xl tabular-nums">{formatPrice(totals.totalCents)}</dd>
        </div>
      </dl>
    </section>
  );
}
