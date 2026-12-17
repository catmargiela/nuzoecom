import Image from "next/image";
import { COLORS } from "@/lib/catalog/colors";
import { galleryFor } from "@/lib/catalog/gallery";
import type { CartSummary } from "@/lib/cart/cart-lines";
import { shippingCents as flatShippingCents } from "@/lib/checkout/shipping";
import { formatPrice } from "@/lib/format";
import { SITE } from "@/lib/site";

interface OrderRecapProps {
  cart: CartSummary;
  /** Reopens the cart drawer so quantities can still be changed. */
  onEditCart: () => void;
  /** Shipping paid with loyalty points. */
  freeShipping: boolean;
}

/** Read-only summary of the order: lines, shipping and total, as Stripe will charge them. */
export function OrderRecap({ cart, onEditCart, freeShipping }: OrderRecapProps) {
  const shippingCents = freeShipping ? 0 : flatShippingCents();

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
              <Image src={galleryFor(item.product, item.colorId)[0]} alt="" fill sizes="80px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl leading-tight">{item.product.name}</p>
              <p className="text-sm text-ink-soft">
                Coloris : {COLORS[item.colorId].name} · Quantité : {item.quantity}
              </p>
            </div>
            <p className="shrink-0 tabular-nums">{formatPrice(item.lineTotalCents)}</p>
          </li>
        ))}
      </ul>

      <dl className="mt-2 space-y-1.5 border-t border-line pt-4">
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Sous-total</dt>
          <dd className="tabular-nums">{formatPrice(cart.subtotalCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">
            Livraison suivie{" "}
            <span className="text-sm">
              ({SITE.deliveryDays.min} à {SITE.deliveryDays.max} jours ouvrés)
            </span>
          </dt>
          <dd className="tabular-nums">{freeShipping ? "Offerte" : formatPrice(shippingCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1.5">
          <dt className="text-lg">Total TTC</dt>
          <dd aria-live="polite" className="font-display text-2xl tabular-nums">{formatPrice(cart.subtotalCents + shippingCents)}</dd>
        </div>
      </dl>
    </section>
  );
}
