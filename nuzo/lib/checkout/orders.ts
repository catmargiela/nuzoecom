import "server-only";
import { io } from "next/cache";
import { getStripeSetup } from "../stripe/server";
import { CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY } from "./source";

export interface OrderConfirmation {
  /** False for payment methods confirmed later (bank transfer, SEPA debit). */
  readonly paid: boolean;
  readonly firstName: string | null;
  readonly email: string | null;
  readonly totalCents: number;
}

const SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]{1,255}$/;

/**
 * The confirmation URL can end up in a history or a screenshot: show just
 * enough of the address for the buyer to recognise it ("ca•••@gmail.com").
 */
function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••";
  return `${email.slice(0, Math.min(2, at))}•••${email.slice(at)}`;
}

/**
 * Reads the order back from Stripe: the return URL alone proves nothing, the
 * session id has to belong to a completed Checkout Session.
 */
export async function getOrderConfirmation(sessionId: unknown): Promise<OrderConfirmation | null> {
  if (typeof sessionId !== "string" || !SESSION_ID_PATTERN.test(sessionId)) return null;
  const setup = getStripeSetup();
  if (!setup) return null;
  // The Stripe SDK reads the clock before its request, which Cache Components refuses
  // while prerendering: io() keeps this lookup at request time.
  await io();
  try {
    const session = await setup.stripe.checkout.sessions.retrieve(sessionId);
    if (session.status !== "complete") return null;
    if (session.metadata?.[CHECKOUT_SOURCE_KEY] !== CHECKOUT_SOURCE) return null;
    const name = session.customer_details?.name?.trim();
    const email = session.customer_details?.email;
    return {
      paid: session.payment_status === "paid",
      firstName: name ? name.split(/\s+/)[0] : null,
      email: email ? maskEmail(email) : null,
      totalCents: session.amount_total ?? 0,
    };
  } catch (error: unknown) {
    console.error("[checkout] Session lookup failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
