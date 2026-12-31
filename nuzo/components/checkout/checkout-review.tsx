"use client";

import { useCart } from "@/lib/cart/cart-store";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { routes } from "@/lib/routes";
import { useCartDrawer } from "../cart/cart-drawer-context";
import { ButtonLink } from "../ui/button";
import { AddressForm, type CheckoutDefaults } from "./address-form";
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
  const { open } = useCartDrawer();
  // The cart lives in localStorage: wait for the browser before saying it is empty.
  const hydrated = useHydrated();

  if (!hydrated) return <CheckoutSkeleton />;

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 py-16 text-center">
        <p className="font-display text-3xl italic">Votre panier est vide.</p>
        <ButtonLink href={routes.shop}>Découvrir la boutique</ButtonLink>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      {/* Recap first on small screens: the page is a review before anything else. */}
      <div className="lg:sticky lg:top-40 lg:order-2">
        <OrderRecap cart={cart} onEditCart={open} />
      </div>
      <div className="lg:order-1">
        <AddressForm items={cart.items} defaults={defaults} />
      </div>
    </div>
  );
}
