import "server-only";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import type { Database } from "../db/client";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { failedCheckouts, loyaltyEntries, orderEvents, orderItems, orders, productSettings } from "../db/schema";
import { earnedEntry, rewardEntry } from "../loyalty/order-entries";
import { ACCOUNT_EMAIL_KEY, CHECKOUT_SOURCE, CHECKOUT_SOURCE_KEY } from "../checkout/source";

export type RecordResult = "recorded" | "duplicate" | "ignored" | "needs_review";

type NewOrder = typeof orders.$inferInsert;
type NewItem = typeof orderItems.$inferInsert;

/** Why a paid session could not become an order. Codes only: no personal data. */
type RejectReason = "missing_items" | "missing_product_data" | "missing_customer" | "missing_address" | "amount_mismatch";

type Built =
  | { readonly ok: true; readonly order: NewOrder; readonly items: readonly NewItem[] }
  | { readonly ok: false; readonly reason: RejectReason };

/** Postgres error code for a unique constraint violation. */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  // The driver may wrap the Postgres error: look one level down too.
  const codeOf = (value: unknown): unknown =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined;
  const cause = error instanceof Error ? error.cause : undefined;
  return codeOf(error) === UNIQUE_VIOLATION || codeOf(cause) === UNIQUE_VIOLATION;
}

/** Slug and colour stamped on each Stripe product by the checkout (see session-params.ts). */
function toItem(orderId: string, line: Stripe.LineItem): NewItem | null {
  const product = line.price?.product;
  const unitCents = line.price?.unit_amount;
  if (!product || typeof product === "string" || product.deleted) return null;
  const { slug, color } = product.metadata;
  if (!slug || !color || !line.quantity || unitCents == null) return null;
  return {
    orderId,
    productSlug: slug,
    colorId: color,
    name: line.description ?? product.name,
    unitCents,
    quantity: line.quantity,
  };
}

/** Amounts must come from Stripe, in euros, and add up: lines + shipping = total. */
function amountsOf(session: Stripe.Checkout.Session, items: readonly NewItem[]) {
  const subtotal = session.amount_subtotal;
  const total = session.amount_total;
  const shipping = session.total_details?.amount_shipping ?? 0;
  const linesSum = items.reduce((sum, item) => sum + item.unitCents * item.quantity, 0);
  const consistent =
    session.currency === "eur" && subtotal != null && total != null && linesSum === subtotal && subtotal + shipping === total;
  return consistent ? { subtotalCents: subtotal, shippingCents: shipping, totalCents: total, currency: "eur" } : null;
}

function build(session: Stripe.Checkout.Session, lines: readonly Stripe.LineItem[]): Built {
  const id = randomUUID();
  if (lines.length === 0) return { ok: false, reason: "missing_items" };
  const maybeItems = lines.map((line) => toItem(id, line));
  const items = maybeItems.filter((item): item is NewItem => item !== null);
  if (items.length !== maybeItems.length) return { ok: false, reason: "missing_product_data" };

  const email = session.customer_details?.email?.trim().toLowerCase();
  if (!email) return { ok: false, reason: "missing_customer" };
  const shipping = session.collected_information?.shipping_details;
  const address = shipping?.address;
  if (!shipping || !address?.line1 || !address.postal_code || !address.city || !address.country) {
    return { ok: false, reason: "missing_address" };
  }
  const amounts = amountsOf(session, items);
  if (!amounts) return { ok: false, reason: "amount_mismatch" };

  const paymentIntent = session.payment_intent;
  const order: NewOrder = {
    id,
    stripeSessionId: session.id,
    stripePaymentIntentId: typeof paymentIntent === "string" ? paymentIntent : (paymentIntent?.id ?? null),
    accountEmail: session.metadata?.[ACCOUNT_EMAIL_KEY]?.trim().toLowerCase() || null,
    email,
    customerName: shipping.name,
    phone: session.customer_details?.phone ?? null,
    shippingLine1: address.line1,
    shippingLine2: address.line2 || null,
    shippingPostalCode: address.postal_code,
    shippingCity: address.city,
    shippingCountry: address.country,
    ...amounts,
  };
  return { ok: true, order, items };
}

/**
 * Saves a paid Checkout Session as an order, its items and its first status event,
 * in one transaction. Stripe may deliver the same event twice: the unique session id
 * turns the second delivery into "duplicate" instead of a second order.
 * A session whose data is incomplete will never succeed on retry: it is parked in
 * failed_checkouts ("needs_review") so the payment is not lost and Stripe stops retrying.
 * Database errors are thrown, so the caller answers 500 and Stripe retries later.
 * `lines` are the session's line items with `data.price.product` expanded.
 */
export async function recordPaidSession(
  db: Database,
  session: Stripe.Checkout.Session,
  lines: readonly Stripe.LineItem[],
): Promise<RecordResult> {
  if (session.metadata?.[CHECKOUT_SOURCE_KEY] !== CHECKOUT_SOURCE) return "ignored";
  if (session.payment_status !== "paid") return "ignored";

  const built = build(session, lines);
  if (!built.ok) {
    console.error(`[orders] Session ${session.id} needs review: ${built.reason}`);
    await db.insert(failedCheckouts).values({ stripeSessionId: session.id, reason: built.reason }).onConflictDoNothing();
    return "needs_review";
  }

  // Units sold per product (all colours), taken off tracked stock in the same transaction:
  // a duplicate webhook fails on the unique session id and decrements nothing.
  const sold = new Map<string, number>();
  for (const item of built.items) sold.set(item.productSlug, (sold.get(item.productSlug) ?? 0) + item.quantity);
  // Always in the same order, so that two sales at once cannot block each other.
  const units = [...sold].sort(([a], [b]) => (a < b ? -1 : 1));

  // Points move with the order: a duplicate delivery fails before them, like the stock.
  // The reward row already exists (reserved at checkout): it is attached to the order.
  const earned = earnedEntry(built.order);
  const reward = rewardEntry(built.order, session.metadata);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(orders).values(built.order);
      await tx.insert(orderItems).values([...built.items]);
      await tx.insert(orderEvents).values({ orderId: built.order.id, status: "paid" });
      for (const [slug, quantity] of units) {
        await tx
          .update(productSettings)
          .set({ stock: sql`greatest(${productSettings.stock} - ${quantity}, 0)` })
          .where(and(eq(productSettings.slug, slug), isNotNull(productSettings.stock)));
      }
      if (earned) await tx.insert(loyaltyEntries).values(earned);
      if (reward) {
        await tx
          .insert(loyaltyEntries)
          .values(reward)
          .onConflictDoUpdate({ target: loyaltyEntries.checkoutRef, set: { orderId: reward.orderId, expiresAt: null } });
      }
    });
    return "recorded";
  } catch (error: unknown) {
    if (isUniqueViolation(error)) return "duplicate";
    throw error;
  }
}
