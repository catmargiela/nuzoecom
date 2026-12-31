import "server-only";
import type { Database } from "../db/client";
import { getOpenReturnDeadline, getOrderDetail, listOrders, type OrderDetail, type OrderWithItems } from "../orders/queries";
import { ORDER_FILTERS } from "../orders/status";
import { listReviewableProducts } from "../reviews/queries";
import { getPreferredAddress, type SavedAddress } from "./addresses";
import { listNotifications, type Notification } from "./notifications";

/** Everything the account home shows. */
export interface AccountDashboardData {
  /** Newest first. */
  readonly orders: readonly OrderWithItems[];
  readonly latestOrder: OrderDetail | null;
  /** Last day to ask for a return of the latest order, or null when it is not possible. */
  readonly returnDeadline: Date | null;
  readonly notifications: readonly Notification[];
  /** Products received and not reviewed yet. */
  readonly reviewableSlugs: readonly string[];
  readonly address: SavedAddress | null;
}

/** Reads the account home for the e-mail of the session: every query filters on it. */
export async function getAccountDashboard(db: Database, email: string): Promise<AccountDashboardData> {
  const [orders, notifications, reviewableSlugs, address] = await Promise.all([
    listOrders(db, email, ORDER_FILTERS[0]),
    listNotifications(db, email),
    listReviewableProducts(db, email),
    getPreferredAddress(db, email),
  ]);
  const newest = orders[0];
  const [latestOrder, returnDeadline] = newest
    ? await Promise.all([
        getOrderDetail(db, email, newest.id),
        newest.status === "delivered" ? getOpenReturnDeadline(db, newest.id) : null,
      ])
    : [null, null];
  return { orders, latestOrder, returnDeadline, notifications, reviewableSlugs, address };
}
