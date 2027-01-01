import type { ShopSettings } from "../settings/types";

/** A discount code the customer may use, as the browser and the payment both see it. */
export interface Discount {
  readonly id: string;
  readonly code: string;
  readonly kind: "percentage" | "fixed_amount" | "free_shipping";
  /** Percent, cents, or 0 for free shipping. */
  readonly value: number;
  readonly minSubtotalCents: number | null;
}

export interface Totals {
  readonly subtotalCents: number;
  /** Taken off the products, never off shipping. */
  readonly discountCents: number;
  readonly shippingCents: number;
  readonly totalCents: number;
}

/** True when the cart holds enough for the code. */
export const reachesMinimum = (discount: Discount, subtotalCents: number): boolean => subtotalCents >= (discount.minSubtotalCents ?? 0);

function discountOn(subtotalCents: number, discount: Discount | null): number {
  if (!discount || !reachesMinimum(discount, subtotalCents)) return 0;
  if (discount.kind === "percentage") return Math.round((subtotalCents * discount.value) / 100);
  return discount.kind === "fixed_amount" ? Math.min(discount.value, subtotalCents) : 0;
}

/** The only place where a total is computed: what the cart shows is what Stripe is asked to charge. */
export function totalsOf(
  subtotalCents: number,
  settings: Pick<ShopSettings, "shippingCents" | "freeShippingFromCents">,
  discount: Discount | null = null,
): Totals {
  const discountCents = discountOn(subtotalCents, discount);
  const offered = discount?.kind === "free_shipping" && reachesMinimum(discount, subtotalCents);
  const reached = settings.freeShippingFromCents !== null && subtotalCents - discountCents >= settings.freeShippingFromCents;
  const shippingCents = offered || reached ? 0 : settings.shippingCents;
  return { subtotalCents, discountCents, shippingCents, totalCents: subtotalCents - discountCents + shippingCents };
}

/** False for a code that saves nothing, like free shipping when it is already free. */
export const changesTotal = (subtotalCents: number, settings: Parameters<typeof totalsOf>[1], discount: Discount): boolean =>
  totalsOf(subtotalCents, settings, discount).totalCents !== totalsOf(subtotalCents, settings).totalCents;
