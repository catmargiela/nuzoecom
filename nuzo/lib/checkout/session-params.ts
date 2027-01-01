import "server-only";
import type Stripe from "stripe";
import type { CartItem } from "../cart/cart-lines";
import { itemName } from "../orders/item-name";
import { routes } from "../routes";
import { SITE } from "../site";
import { SHIPPING_COUNTRIES } from "./address";
import type { Quote } from "./quote";
import { ACCOUNT_EMAIL_KEY, CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY, DISCOUNT_CODE_KEY, DISCOUNT_ID_KEY } from "./source";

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
  const photo = item.choice.images[0];
  const images = photo && siteUrl.protocol === "https:" ? [new URL(typeof photo === "string" ? photo : photo.src, siteUrl).href] : [];
  return {
    quantity: item.quantity,
    price_data: {
      currency: "eur",
      unit_amount: item.choice.priceCents,
      product_data: {
        name: itemName(item.product.name, item.choice.name),
        images,
        metadata: { slug: item.slug, color: item.colorId, ...(item.choice.variantId ? { variant: item.choice.variantId } : {}) },
      },
    },
  };
}

function shippingOption({ settings, totals }: Quote): Stripe.Checkout.SessionCreateParams.ShippingOption {
  return {
    shipping_rate_data: {
      type: "fixed_amount",
      display_name: totals.shippingCents === 0 ? "Livraison offerte" : "Livraison standard",
      fixed_amount: { amount: totals.shippingCents, currency: "eur" },
      delivery_estimate: {
        minimum: { unit: "business_day", value: settings.deliveryDays.min },
        maximum: { unit: "business_day", value: settings.deliveryDays.max },
      },
    },
  };
}

const SESSION_LIFETIME_SECONDS = 35 * 60;

interface SessionInput {
  readonly quote: Quote;
  readonly siteUrl: URL;
  readonly customerId: string;
  readonly accountEmail: string;
  /** Takes exactly the quote's discount off; null without one. */
  readonly couponId: string | null;
}

/**
 * Checkout Session for a cart that was already validated against the catalog:
 * every amount comes from the server-side data, never from the browser.
 * The customer carries the address checked on the review page, which Stripe prefills.
 */
export function buildSessionParams({ quote, siteUrl, customerId, accountEmail, couponId }: SessionInput): SessionParams {
  const { cart, discount } = quote;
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
      ...(discount ? { [DISCOUNT_ID_KEY]: discount.id, [DISCOUNT_CODE_KEY]: discount.code } : {}),
    },
    customer: customerId,
    customer_update: { name: "auto", shipping: "auto" },
    line_items: cart.items.map((item) => toLineItem(item, siteUrl)),
    shipping_address_collection: { allowed_countries: ALLOWED_COUNTRIES },
    shipping_options: [shippingOption(quote)],
    ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
    phone_number_collection: { enabled: true },
    branding_settings: BRANDING,
    success_url: successUrl,
    cancel_url: new URL(routes.orderCancelled, siteUrl).href,
    // Short-lived (Stripe's minimum is 30 min): an open payment page keeps the price and
    // stock checked when it was created, so it must not linger for the default 24 h.
    expires_at: Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS,
  };
}
