"use server";

import { createHash } from "node:crypto";
import { updateTag } from "next/cache";
import Stripe from "stripe";
import { rememberCheckoutAddress } from "../account/remember-address";
import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { claimRateLimit } from "../rate-limit";
import { MAX_CART_LINES, type CartSummary } from "../cart/cart-lines";
import { CATALOG_TAG } from "../catalog/live";
import { SETTINGS_TAG } from "../settings/live";
import { getStripeSetup, type StripeSetup } from "../stripe/server";
import { parseShippingAddress, type AddressErrors, type ShippingAddress } from "./address";
import { quoteCheckout, type Quote } from "./quote";
import { buildSessionParams } from "./session-params";
import { CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY } from "./source";
import type { Discount } from "./totals";

export interface CheckoutError {
  readonly error: string;
  /** Per-field messages when the address did not pass the server check. */
  readonly fieldErrors?: AddressErrors;
  /** What the code on screen has become: null when it does not apply any more, absent when nothing is known. */
  readonly discount?: Discount | null;
}

export type CheckoutResult = CheckoutError | { readonly paymentUrl: string };

const MESSAGES = {
  unavailable: "Le paiement en ligne est momentanément indisponible. Réessayez dans quelques instants.",
  empty: "Votre panier ne contient aucun article disponible.",
  address: "Vérifiez les champs signalés avant de continuer.",
  failed: "Le paiement n’a pas pu démarrer. Réessayez dans quelques instants.",
  signedOut: "Votre session a expiré. Reconnectez-vous pour finaliser votre commande.",
  tooMany: "Trop de tentatives de paiement en peu de temps. Réessayez dans une heure ou écrivez-nous.",
} as const;

function customerParams(address: ShippingAddress): Stripe.CustomerCreateParams {
  const name = `${address.firstName} ${address.lastName}`;
  const postal = {
    line1: address.line1,
    line2: address.line2 || undefined,
    postal_code: address.postalCode,
    city: address.city,
    country: address.country,
  };
  return {
    email: address.email,
    name,
    phone: address.phone,
    address: postal,
    shipping: { name, phone: address.phone, address: postal },
    metadata: { [CHECKOUT_SOURCE_KEY]: CHECKOUT_SOURCE },
  };
}

/**
 * Same address and cart within 24 hours → Stripe returns the customer it already
 * created, so double clicks and retries do not pile up duplicates.
 */
function customerIdempotencyKey(address: ShippingAddress, cart: CartSummary): string {
  const lines = cart.items.map((item) => [item.slug, item.colorId, item.quantity]);
  const digest = createHash("sha256").update(JSON.stringify({ address, lines })).digest("hex");
  return `nuzo-customer-${digest}`;
}

/** Attempts one account may make per hour: generous for a customer, a wall for a script. */
const MAX_CHECKOUTS_PER_HOUR = 20;

/** Stripe messages often quote the rejected value (an e-mail, a phone): log only its codes. */
function describeError(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) {
    return [error.type, error.code, error.param].filter(Boolean).join(" / ");
  }
  return error instanceof Error ? error.name : "unknown error";
}

/**
 * The discount as Stripe applies it: an amount already computed here, for one payment.
 * Free shipping is not one: the shipping option is then simply free.
 */
async function createCoupon(stripe: Stripe, { discount, totals }: Quote): Promise<string | null> {
  if (!discount || totals.discountCents === 0) return null;
  const coupon = await stripe.coupons.create({ amount_off: totals.discountCents, currency: "eur", duration: "once", max_redemptions: 1, name: discount.code });
  return coupon.id;
}

async function openPaymentPage(setup: StripeSetup, quote: Quote, address: ShippingAddress, accountEmail: string): Promise<string | null> {
  const { stripe, siteUrl } = setup;
  try {
    const [customer, couponId] = await Promise.all([
      stripe.customers.create(customerParams(address), { idempotencyKey: customerIdempotencyKey(address, quote.cart) }),
      createCoupon(stripe, quote),
    ]);
    const session = await stripe.checkout.sessions.create(buildSessionParams({ quote, siteUrl, customerId: customer.id, accountEmail, couponId }));
    return session.url;
  } catch (error: unknown) {
    // No cleanup of the customer: a retry with the same key gets it back from Stripe.
    console.error("[checkout] Session creation failed:", describeError(error));
    return null;
  }
}

/**
 * Public entry point: anyone can POST here, so the cart is re-validated and re-priced
 * from the database, and the address is checked again. The browser only says which items,
 * how many, where to deliver, and what total it showed: another total is never charged.
 * On success, gives the address of Stripe's payment page, with the address prefilled.
 */
export async function startCheckout(rawLines: unknown, rawAddress: unknown, rawShown: unknown): Promise<CheckoutResult> {
  const setup = getStripeSetup();
  if (!setup) {
    console.error("[checkout] Stripe is not configured: set STRIPE_SECRET_KEY and SITE_URL.");
    return { error: MESSAGES.unavailable };
  }
  // Ordering requires an account: the order is attached to it (see lib/orders/record.ts).
  const accountEmail = await sessionEmail();
  if (!accountEmail) return { error: MESSAGES.signedOut };
  if (!Array.isArray(rawLines) || rawLines.length > MAX_CART_LINES) return { error: MESSAGES.empty };

  // The receipt goes to the signed-in account, whatever the request says: the shop's
  // receipts must not become a way to write to strangers.
  const parsed = parseShippingAddress(
    typeof rawAddress === "object" && rawAddress !== null ? { ...rawAddress, email: accountEmail } : rawAddress,
  );
  if (!parsed.ok) return { error: MESSAGES.address, fieldErrors: parsed.errors };

  // Each attempt reads the whole catalog and creates objects at Stripe: cap them per
  // account. Without a database (local setups) there is nothing to count against.
  const db = getDb();
  if (db && !(await claimRateLimit(db, `checkout:${accountEmail}`, MAX_CHECKOUTS_PER_HOUR))) {
    return { error: MESSAGES.tooMany };
  }

  const quoted = await quoteCheckout(db, accountEmail, rawLines, rawShown);
  if (!quoted.ok) {
    if (quoted.reason === "changed") {
      // The page comes back with today's prices along with this answer.
      updateTag(CATALOG_TAG);
      updateTag(SETTINGS_TAG);
    }
    return { error: quoted.error, discount: quoted.reason === "discount" ? null : quoted.discount };
  }
  const paymentUrl = await openPaymentPage(setup, quoted.quote, parsed.address, accountEmail);
  if (!paymentUrl) return { error: MESSAGES.failed };
  // The next order starts from this address. Never blocks the payment.
  if (db) {
    await rememberCheckoutAddress(db, accountEmail, parsed.address).catch((cause: unknown) => {
      console.error("[checkout] Address not remembered:", cause instanceof Error ? cause.name : "unknown error");
    });
  }
  return { paymentUrl };
}
