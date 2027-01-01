"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart/cart-store";
import { changesTotal, totalsOf, type Discount } from "@/lib/checkout/totals";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { useCartDrawer } from "../cart/cart-drawer-context";
import { ButtonLink } from "../ui/button";
import { UnavailableNotice } from "../cart/unavailable-notice";
import { useShopSettings } from "../settings-provider";
import { AddressForm, type CheckoutDefaults } from "./address-form";
import { DiscountField } from "./discount-field";
import { OrderRecap } from "./order-recap";

export function CheckoutSkeleton() {
  return (
    <div role="status" className="min-h-[44rem] animate-pulse rounded-[4px] bg-blush/60">
      <span className="sr-only">Chargement de votre commande…</span>
    </div>
  );
}

interface CheckoutReviewProps {
  /** Account e-mail and preferred saved address, used to prefill the form. */
  defaults: CheckoutDefaults;
}

/** Order review step between the cart and Stripe: summary on one side, delivery details on the other. */
export function CheckoutReview({ defaults }: CheckoutReviewProps) {
  const cart = useCart();
  const settings = useShopSettings();
  const { open } = useCartDrawer();
  const [discount, setDiscount] = useState<Discount | null>(null);
  // The cart lives in localStorage: wait for the browser before saying it is empty.
  const hydrated = useHydrated();

  if (!hydrated) return <CheckoutSkeleton />;

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 py-16 text-center">
        <UnavailableNotice lines={cart.unavailable} />
        <p className="font-display text-3xl italic">Votre panier est vide.</p>
        <ButtonLink href={routes.shop}>Découvrir la boutique</ButtonLink>
      </div>
    );
  }

  const totals = totalsOf(cart.subtotalCents, settings, discount);
  const code = discount && changesTotal(cart.subtotalCents, settings, discount) ? discount.code : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      {/* Recap first on small screens: the page is a review before anything else. */}
      <div className="lg:sticky lg:top-40 lg:order-2">
        <UnavailableNotice lines={cart.unavailable} className="mb-5" />
        <OrderRecap cart={cart} totals={totals} onEditCart={open}>
          <DiscountField items={cart.items} subtotalCents={cart.subtotalCents} discount={discount} isUsed={code !== null} onChange={setDiscount} />
        </OrderRecap>
      </div>
      <div className="lg:order-1">
        <AddressForm items={cart.items} defaults={defaults} shown={{ code, totalCents: totals.totalCents }} onDiscountChange={setDiscount} />
      </div>
    </div>
  );
}
