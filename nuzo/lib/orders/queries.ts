import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { orderEvents, orderItems, orders } from "../db/schema";
import { RETURN_WINDOW_DAYS } from "./returns";
import type { OrderFilter } from "./status";

/*
 * Every query here takes the account e-mail from the session (lib/account/session.ts)
 * and filters on it, so a customer can only ever read their own orders.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the order list shows; Stripe identifiers never leave the server. */
const summaryColumns = {
  id: orders.id,
  number: orders.number,
  status: orders.status,
  totalCents: orders.totalCents,
  createdAt: orders.createdAt,
};

export type OrderWithItems = Awaited<ReturnType<typeof listOrders>>[number];

/** The customer's orders with their items, newest first. */
export async function listOrders(db: Database, accountEmail: string, filter: OrderFilter, limit = 100) {
  const owned = eq(orders.accountEmail, accountEmail);
  const where = filter.statuses ? and(owned, inArray(orders.status, [...filter.statuses])) : owned;
  const found = await db.select(summaryColumns).from(orders).where(where).orderBy(desc(orders.createdAt)).limit(limit);
  if (found.length === 0) return [];
  // Only ids just read with the ownership filter above.
  const items = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, found.map((order) => order.id)))
    .orderBy(asc(orderItems.name), asc(orderItems.id));
  return found.map((order) => ({ ...order, items: items.filter((item) => item.orderId === order.id) }));
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

/** One order with its items and history; null if the id is malformed or not the customer's. */
export async function getOrderDetail(db: Database, accountEmail: string, id: string) {
  if (!UUID_PATTERN.test(id)) return null;
  const [order] = await db
    .select({
      ...summaryColumns,
      customerName: orders.customerName,
      shippingLine1: orders.shippingLine1,
      shippingLine2: orders.shippingLine2,
      shippingPostalCode: orders.shippingPostalCode,
      shippingCity: orders.shippingCity,
      shippingCountry: orders.shippingCountry,
      subtotalCents: orders.subtotalCents,
      discountCode: orders.discountCode,
      discountCents: orders.discountCents,
      shippingCents: orders.shippingCents,
      carrier: orders.carrier,
      trackingNumber: orders.trackingNumber,
    })
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.accountEmail, accountEmail)));
  if (!order) return null;
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt)),
  ]);
  return { ...order, items, events };
}

/**
 * Last day the customer can ask to return this order, or null when the order is not
 * delivered or the window has closed. The database clock decides, as in the action.
 */
export async function getOpenReturnDeadline(db: Database, orderId: string): Promise<Date | null> {
  // From the first delivery, as in requestReturnAction: a refused return does not reopen it.
  const [row] = await db
    .select({ deadline: sql<string>`min(${orderEvents.createdAt}) + make_interval(days => ${RETURN_WINDOW_DAYS})` })
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.status, "delivered")))
    .having(sql`min(${orderEvents.createdAt}) > now() - make_interval(days => ${RETURN_WINDOW_DAYS})`);
  return row ? new Date(row.deadline) : null;
}
