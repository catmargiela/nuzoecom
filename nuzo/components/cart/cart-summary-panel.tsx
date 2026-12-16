import Link from "next/link";
import type { CartSummary } from "@/lib/cart/cart-lines";
import { shippingCents as flatShippingCents } from "@/lib/checkout/shipping";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { buttonClasses } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";

interface CartSummaryPanelProps {
  cart: CartSummary;
  /** Closes the drawer when the buyer moves on to the review page. */
  onNavigate: () => void;
}

export function CartSummaryPanel({ cart, onNavigate }: CartSummaryPanelProps) {
  const shippingCents = flatShippingCents();

  return (
    <div className="border-t border-line px-6 pt-5 pb-6">
      <dl className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Sous-total</dt>
          <dd className="tabular-nums">{formatPrice(cart.subtotalCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Livraison</dt>
          <dd className="tabular-nums">{formatPrice(shippingCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1.5">
          <dt className="text-lg">Total</dt>
          <dd className="font-display text-2xl tabular-nums">
            {formatPrice(cart.subtotalCents + shippingCents)}
          </dd>
        </div>
      </dl>
      <Link href={routes.checkout} onClick={onNavigate} className={buttonClasses("primary", "mt-5 w-full")}>
        Valider ma commande
        <ArrowRightIcon />
      </Link>
      <p className="mt-3 text-center text-sm text-ink-soft">
        Paiement 100 % sécurisé par Stripe
      </p>
    </div>
  );
}
