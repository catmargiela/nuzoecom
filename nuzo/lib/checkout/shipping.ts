import { SITE } from "../site";

/** Shipping fee in cents: a flat rate on every order, never free. */
export function shippingCents(): number {
  return SITE.standardShippingCents;
}
