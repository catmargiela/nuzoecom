"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { rememberCheckoutAddress } from "../account/remember-address";
import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { releaseReservation, reserveFreeShipping } from "../loyalty/reserve";
import { claimRateLimit } from "../rate-limit";
import { priceCartFresh } from "./live-cart";
import type { CartSummary } from "../cart/cart-lines";
import { getStripeSetup } from "../stripe/server";
import { parseShippingAddress, type AddressErrors, type ShippingAddress } from "./address";
import { buildSessionParams } from "./session-params";
import { CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY } from "./source";

export interface CheckoutError {
  readonly error: string;
  /** Per-field messages when the address did not pass the server check. */
  readonly fieldErrors?: AddressErrors;
}

/** More raw lines than any real cart can hold (4 products × 5 colours). */
const MAX_RAW_LINES = 30;

const MESSAGES = {
  unavailable: "Le paiement en ligne est momentanément indisponible. Réessayez dans quelques instants.",
  empty: "Votre panier ne contient aucun article disponible.",
  address: "Vérifiez les champs signalés avant de continuer.",
  failed: "Le paiement n’a pas pu démarrer. Réessayez dans quelques instants.",
  signedOut: "Votre session a expiré. Reconnectez-vous pour finaliser votre commande.",
  tooMany: "Trop de tentatives de paiement en peu de temps. Réessayez dans une heure ou écrivez-nous.",
  points: "Vous n’avez pas assez de points pour la livraison offerte. Décochez l’option pour continuer.",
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

/** Stripe messages often quote the rejected value (an e-mail, a phone): log only its codes. */
/** Payment pages one account may open per hour: generous for a customer, a wall for a script. */
const MAX_CHECKOUTS_PER_HOUR = 10;

function describeError(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) {
    return [error.type, error.code, error.param].filter(Boolean).join(" / ");
  }
  return error instanceof Error ? error.name : "unknown error";
}

/**
 * Public entry point: anyone can POST here, so the cart is re-validated and
 * re-priced from the catalog, and the address is checked again. The browser
 * only says which items, how many, and where to deliver.
 * On success, redirects to Stripe's payment page with the address prefilled.
 */
export async function startCheckout(rawLines: unknown, rawAddress: unknown, rawUseReward: unknown = false): Promise<CheckoutError> {
  const setup = getStripeSetup();
  if (!setup) {
    console.error("[checkout] Stripe is not configured: set STRIPE_SECRET_KEY and SITE_URL.");
    return { error: MESSAGES.unavailable };
  }
  // Ordering requires a Google account: the order is attached to it (see lib/orders/record.ts).
  const accountEmail = await sessionEmail();
  if (!accountEmail) return { error: MESSAGES.signedOut };
  if (!Array.isArray(rawLines) || rawLines.length > MAX_RAW_LINES) return { error: MESSAGES.empty };

  const db = getDb();
  const priced = await priceCartFresh(db, rawLines);
  if (!priced.ok) {
    if (priced.reason === "stock") return { error: `${priced.name ?? "Un article"} n’est plus disponible en quantité suffisante. Ajustez votre panier.` };
    return { error: priced.reason === "empty" ? MESSAGES.empty : MESSAGES.unavailable };
  }
  const { cart } = priced;

  // The receipt goes to the signed-in account, whatever the request says: the shop's
  // receipts must not become a way to write to strangers.
  const parsed = parseShippingAddress(
    typeof rawAddress === "object" && rawAddress !== null ? { ...rawAddress, email: accountEmail } : rawAddress,
  );
  if (!parsed.ok) return { error: MESSAGES.address, fieldErrors: parsed.errors };

  // Each attempt creates objects at Stripe: cap them per account. Without a database
  // (local setups) there is nothing to count against, and orders cannot be recorded either.
  if (db && !(await claimRateLimit(db, `checkout:${accountEmail}`, MAX_CHECKOUTS_PER_HOUR))) {
    return { error: MESSAGES.tooMany };
  }

  // Points are reserved now, so two payment pages cannot spend them twice; the paid
  // order claims the reservation (lib/orders/record.ts), an unpaid one lets it expire.
  let reservation: string | null = null;
  if (rawUseReward === true) {
    reservation = db ? await reserveFreeShipping(db, accountEmail) : null;
    if (!reservation) return { error: MESSAGES.points };
  }

  const { stripe, siteUrl } = setup;
  let paymentUrl: string | null;
  try {
    const customer = await stripe.customers.create(customerParams(parsed.address), {
      idempotencyKey: customerIdempotencyKey(parsed.address, cart),
    });
    const session = await stripe.checkout.sessions.create(buildSessionParams(cart, siteUrl, customer.id, accountEmail, reservation));
    paymentUrl = session.url;
  } catch (error: unknown) {
    // No cleanup of the customer: a retry with the same key gets it back from Stripe.
    console.error("[checkout] Session creation failed:", describeError(error));
    if (db && reservation) await releaseReservation(db, reservation).catch(() => undefined);
    return { error: MESSAGES.failed };
  }
  if (!paymentUrl) return { error: MESSAGES.failed };
  // The next order starts from this address. Never blocks the payment.
  if (db) {
    await rememberCheckoutAddress(db, accountEmail, parsed.address).catch((cause: unknown) => {
      console.error("[checkout] Address not remembered:", cause instanceof Error ? cause.name : "unknown error");
    });
  }
  // Outside the try block: redirect() works by throwing.
  redirect(paymentUrl);
}
