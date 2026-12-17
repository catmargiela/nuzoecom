import { SITE } from "../site";

/** Shipping fee in cents: a flat rate on every order (free only with a loyalty reward). */
export function shippingCents(): number {
  return SITE.standardShippingCents;
}
