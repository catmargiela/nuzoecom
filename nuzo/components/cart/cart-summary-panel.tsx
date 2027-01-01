import Link from "next/link";
import type { CartSummary } from "@/lib/cart/cart-lines";
import { totalsOf } from "@/lib/checkout/totals";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { useShopSettings } from "../settings-provider";
import { buttonClasses } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";

interface CartSummaryPanelProps {
  cart: CartSummary;
  /** Closes the drawer when the buyer moves on to the review page. */
  onNavigate: () => void;
}

export function CartSummaryPanel({ cart, onNavigate }: CartSummaryPanelProps) {
  const settings = useShopSettings();
  const { subtotalCents, shippingCents, totalCents } = totalsOf(cart.subtotalCents, settings);
  const missingCents = (settings.freeShippingFromCents ?? 0) - subtotalCents;

  return (
    <div className="border-t border-line px-6 pt-5 pb-6">
      <dl className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Sous-total</dt>
          <dd className="tabular-nums">{formatPrice(subtotalCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-ink-soft">Livraison</dt>
          <dd className="tabular-nums">{shippingCents === 0 ? "Offerte" : formatPrice(shippingCents)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1.5">
          <dt className="text-lg">Total</dt>
          <dd className="font-display text-2xl tabular-nums">
            {formatPrice(totalCents)}
          </dd>
        </div>
      </dl>
      {shippingCents > 0 && missingCents > 0 ? (
        <p className="mt-2 text-sm text-ink-soft">Plus que {formatPrice(missingCents)} d’articles pour la livraison offerte.</p>
      ) : null}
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
