import type { OrderStatus } from "../db/schema";

/**
 * Statuses an order may move to from each status. Keeps the back office from
 * mistakes such as "delivered" before "shipped". Refunds themselves are made
 * in the Stripe dashboard; "refunded" only records that it was done.
 */
export const NEXT_STATUSES: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "return_requested"],
  delivered: ["return_requested"],
  // Back to "delivered" = return refused; the 14-day window still counts from the first delivery.
  return_requested: ["returned", "delivered"],
  returned: ["refunded"],
  refunded: [],
  cancelled: ["refunded"],
};

export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}
