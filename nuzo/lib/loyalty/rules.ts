import type { LoyaltyReason } from "../db/schema";

/** Points earned per whole euro of products paid (shipping excluded). */
export const POINTS_PER_EURO = 1;
/** Points spent for free shipping on one order. */
export const FREE_SHIPPING_POINTS = 100;
/** Points for a published review (once per product received). */
export const REVIEW_POINTS = 5;

/** Checkout Session metadata saying the order uses a loyalty reward. */
export const LOYALTY_REWARD_KEY = "loyalty_reward";
export const FREE_SHIPPING_REWARD = "free_shipping";
/** Checkout Session metadata naming the reserved points row (lib/loyalty/reserve.ts). */
export const LOYALTY_RESERVATION_KEY = "loyalty_reservation";

export function pointsForSubtotal(subtotalCents: number): number {
  return Math.floor(subtotalCents / 100) * POINTS_PER_EURO;
}

export const LOYALTY_REASON_LABELS: Readonly<Record<LoyaltyReason, string>> = {
  order: "Commande",
  order_reversed: "Commande annulée ou retournée",
  reward_used: "Livraison offerte",
  reward_refunded: "Livraison offerte rendue (commande annulée)",
  review: "Avis publié",
};
