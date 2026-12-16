import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import type { Database } from "../db/client";
import { failedCheckouts, orderEvents, orderItems, orders, supportRequests, type SupportStatus } from "../db/schema";
import type { OrderFilter } from "../orders/status";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Search by order number ("1024") or by part of the customer's e-mail or name. */
function searchCondition(search: string): SQL | undefined {
  const term = search.trim().slice(0, 100);
  if (!term) return undefined;
  // Digits only, at most 9 of them: stays inside Postgres' integer range.
  const digits = term.replace(/^n°\s*/i, "");
  if (/^\d{1,9}$/.test(digits)) return eq(orders.number, Number(digits));
  const pattern = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return or(ilike(orders.email, pattern), ilike(orders.customerName, pattern));
}

export function listAllOrders(db: Database, filter: OrderFilter, search: string) {
  const conditions = [
    filter.statuses ? inArray(orders.status, [...filter.statuses]) : undefined,
    searchCondition(search),
  ].filter((condition): condition is SQL => condition !== undefined);
  return db
    .select({
      id: orders.id,
      number: orders.number,
      status: orders.status,
      customerName: orders.customerName,
      email: orders.email,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(200);
}

export async function getAdminOrder(db: Database, id: string) {
  if (!UUID_PATTERN.test(id)) return null;
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return null;
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(asc(orderEvents.createdAt)),
  ]);
  return { ...order, items, events };
}

export type AdminOrder = NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;

export function listFailedCheckouts(db: Database) {
  return db.select().from(failedCheckouts).orderBy(desc(failedCheckouts.createdAt)).limit(200);
}

export function listAllSupportRequests(db: Database, status: SupportStatus | null) {
  return db
    .select()
    .from(supportRequests)
    .where(status ? eq(supportRequests.status, status) : undefined)
    .orderBy(desc(supportRequests.createdAt))
    .limit(200);
}
