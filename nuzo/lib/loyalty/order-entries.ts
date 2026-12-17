import type { loyaltyEntries, orders } from "../db/schema";
import { FREE_SHIPPING_POINTS, FREE_SHIPPING_REWARD, LOYALTY_RESERVATION_KEY, LOYALTY_REWARD_KEY, pointsForSubtotal } from "./rules";

type NewEntry = typeof loyaltyEntries.$inferInsert;
type NewOrder = typeof orders.$inferInsert;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Points earned on the products of a paid order; none without a signed-in account. */
export function earnedEntry(order: NewOrder): NewEntry | null {
  const points = pointsForSubtotal(order.subtotalCents);
  return order.accountEmail && points > 0
    ? { accountEmail: order.accountEmail, points, reason: "order", orderId: order.id }
    : null;
}

/**
 * The free-shipping reward of a paid order, when the session asked for it and Stripe
 * indeed charged no shipping. Carries the reservation id made at checkout, so the
 * caller attaches that row to the order instead of spending the points a second time.
 */
export function rewardEntry(order: NewOrder, metadata: Readonly<Record<string, string>> | null): NewEntry | null {
  const ref = metadata?.[LOYALTY_RESERVATION_KEY];
  const used = metadata?.[LOYALTY_REWARD_KEY] === FREE_SHIPPING_REWARD && order.shippingCents === 0;
  if (!order.accountEmail || !used || !ref || !UUID_PATTERN.test(ref)) return null;
  return {
    accountEmail: order.accountEmail,
    points: -FREE_SHIPPING_POINTS,
    reason: "reward_used",
    orderId: order.id,
    checkoutRef: ref,
  };
}
