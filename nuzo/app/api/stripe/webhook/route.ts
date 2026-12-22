import Stripe from "stripe";
import { getDb } from "@/lib/db/client";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { CATALOG_TAG } from "@/lib/catalog/settings";
import { deliverPendingEmails } from "@/lib/email/outbox";
import { queueNewOrderEmails } from "@/lib/email/order-emails";
import { recordPaidSession } from "@/lib/orders/record";
import { getStripeSetup } from "@/lib/stripe/server";

/** Events that mean "this Checkout Session is now paid". */
const PAID_EVENTS = new Set<Stripe.Event.Type>([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

/** Logs only identifiers and error types: Stripe payloads hold names, e-mails and addresses. */
function errorName(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) return [error.type, error.code].filter(Boolean).join(" / ");
  return error instanceof Error ? error.name : "unknown error";
}

/**
 * Stripe → shop. The signature proves the call comes from Stripe; anything else gets 400.
 * A 500 makes Stripe retry later (for up to 3 days), so it is returned only for
 * failures worth retrying, such as the database being unreachable.
 */
export async function POST(request: Request): Promise<Response> {
  const setup = getStripeSetup();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const db = getDb();
  if (!setup || !secret || !db) {
    console.error("[stripe-webhook] Not configured: STRIPE_SECRET_KEY, SITE_URL, STRIPE_WEBHOOK_SECRET and DATABASE_URL are required.");
    return new Response("Not configured", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    // The raw body, byte for byte: any parsing before this breaks the signature.
    event = setup.stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (!PAID_EVENTS.has(event.type) || event.data.object.object !== "checkout.session") {
    return new Response("Ignored", { status: 200 });
  }

  try {
    // Read the session again from Stripe, with what the event payload leaves out.
    const sessions = setup.stripe.checkout.sessions;
    const session = await sessions.retrieve(event.data.object.id);
    // A cart holds at most 20 lines (4 products × 5 colours): one page of 100 covers it.
    const lines = await sessions.listLineItems(session.id, { limit: 100, expand: ["data.price.product"] });
    if (lines.has_more) throw new Error("More line items than one page");
    const result = await recordPaidSession(db, session, lines.data);
    // Stock may have changed: the shop pages pick it up on their next visit.
    if (result === "recorded") revalidateTag(CATALOG_TAG, "max");
    if (result === "recorded" || result === "duplicate") {
      // A failure here answers 500: Stripe retries, the order is a "duplicate", the e-mails get queued then.
      await queueNewOrderEmails(db, session.id);
      after(() => deliverPendingEmails(db));
    }
    console.info(`[stripe-webhook] ${event.type} ${session.id}: ${result}`);
    return new Response(result, { status: 200 });
  } catch (error: unknown) {
    console.error(`[stripe-webhook] ${event.type} ${event.id} failed:`, errorName(error));
    return new Response("Retry later", { status: 500 });
  }
}
