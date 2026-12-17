import "server-only";
import type Stripe from "stripe";
import { COLORS } from "../catalog/colors";
import type { CartItem, CartSummary } from "../cart/cart-lines";
import { routes } from "../routes";
import { SITE } from "../site";
import { SHIPPING_COUNTRIES } from "./address";
import { FREE_SHIPPING_REWARD, LOYALTY_RESERVATION_KEY, LOYALTY_REWARD_KEY } from "../loyalty/rules";
import { ACCOUNT_EMAIL_KEY, CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY } from "./source";
import { shippingCents } from "./shipping";

type SessionParams = Stripe.Checkout.SessionCreateParams;
type AllowedCountry = Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry;

/** Countries Stripe accepts as delivery address, the same as the review form. */
const ALLOWED_COUNTRIES: AllowedCountry[] = SHIPPING_COUNTRIES.map((country) => country.code);

/** Brand colours of the payment page, taken from the site's palette. */
const BRANDING: Stripe.Checkout.SessionCreateParams.BrandingSettings = {
  display_name: SITE.name,
  background_color: "#faf3ef",
  button_color: "#9e605b",
  border_style: "rounded",
  font_family: "lora",
};

function toLineItem(item: CartItem, siteUrl: URL): Stripe.Checkout.SessionCreateParams.LineItem {
  // Stripe downloads product images itself: only public HTTPS URLs make sense.
  const images = siteUrl.protocol === "https:" ? [new URL(item.product.image.src, siteUrl).href] : [];
  return {
    quantity: item.quantity,
    price_data: {
      currency: "eur",
      unit_amount: item.product.priceCents,
      product_data: {
        name: `${item.product.name} — ${COLORS[item.colorId].name}`,
        images,
        metadata: { slug: item.slug, color: item.colorId },
      },
    },
  };
}

function shippingOption(freeShipping: boolean): Stripe.Checkout.SessionCreateParams.ShippingOption {
  return {
    shipping_rate_data: {
      type: "fixed_amount",
      display_name: freeShipping ? "Livraison offerte (fidélité)" : "Livraison standard",
      fixed_amount: { amount: freeShipping ? 0 : shippingCents(), currency: "eur" },
      delivery_estimate: {
        minimum: { unit: "business_day", value: SITE.deliveryDays.min },
        maximum: { unit: "business_day", value: SITE.deliveryDays.max },
      },
    },
  };
}

/**
 * Checkout Session for a cart that was already validated against the catalog:
 * every amount comes from the server-side product data, never from the browser.
 * The customer carries the address checked on the review page, which Stripe prefills.
 */
const SESSION_LIFETIME_SECONDS = 35 * 60;

export function buildSessionParams(
  cart: CartSummary,
  siteUrl: URL,
  customerId: string,
  accountEmail: string,
  /** Points reservation paying for free shipping (lib/loyalty/reserve.ts), if any. */
  rewardReservation: string | null = null,
): SessionParams {
  // Stripe replaces {CHECKOUT_SESSION_ID} itself, so the braces must stay unencoded.
  const successUrl = `${new URL(routes.orderConfirmed, siteUrl).href}?session_id={CHECKOUT_SESSION_ID}`;
  return {
    mode: "payment",
    ui_mode: "hosted_page",
    locale: "fr",
    submit_type: "pay",
    // Marks sessions created by this site, so the confirmation page ignores any other.
    metadata: {
      [CHECKOUT_SOURCE_KEY]: CHECKOUT_SOURCE,
      [ACCOUNT_EMAIL_KEY]: accountEmail,
      ...(rewardReservation
        ? { [LOYALTY_REWARD_KEY]: FREE_SHIPPING_REWARD, [LOYALTY_RESERVATION_KEY]: rewardReservation }
        : {}),
    },
    customer: customerId,
    customer_update: { name: "auto", shipping: "auto" },
    line_items: cart.items.map((item) => toLineItem(item, siteUrl)),
    shipping_address_collection: { allowed_countries: ALLOWED_COUNTRIES },
    shipping_options: [shippingOption(rewardReservation !== null)],
    phone_number_collection: { enabled: true },
    branding_settings: BRANDING,
    success_url: successUrl,
    cancel_url: new URL(routes.orderCancelled, siteUrl).href,
    // Short-lived (Stripe's minimum is 30 min): an open payment page keeps the price and
    // stock checked when it was created, so it must not linger for the default 24 h.
    expires_at: Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS,
  };
}
