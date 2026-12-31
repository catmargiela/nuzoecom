import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import type { Database } from "../db/client";
import { emails, failedCheckouts, ORDER_STATUSES, orderEvents, orderItems, orders, supportRequests, type SupportStatus } from "../db/schema";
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

/** Longest order list shown at once. */
export const MAX_ORDERS = 200;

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
    .limit(MAX_ORDERS);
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

/** Orders in the return flow, with the customer's reason (from the return request event). */
export async function listReturns(db: Database) {
  const result = await db.execute(sql`
    SELECT o.id, o.number, o.status, o.customer_name, o.email, o.total_cents,
           e.note AS reason, e.created_at AS requested_at
    FROM orders o
    LEFT JOIN LATERAL (
      SELECT note, created_at FROM order_events
      WHERE order_id = o.id AND status = 'return_requested'
      ORDER BY created_at DESC LIMIT 1
    ) e ON true
    WHERE o.status IN ('return_requested', 'returned')
    ORDER BY e.created_at ASC NULLS LAST
    LIMIT 200
  `);
  return result.rows.map((row) => ({
    id: String(row.id),
    number: Number(row.number),
    status: ORDER_STATUSES.find((status) => status === row.status) ?? "return_requested",
    customerName: String(row.customer_name),
    email: String(row.email),
    totalCents: Number(row.total_cents) || 0,
    reason: typeof row.reason === "string" ? row.reason : null,
    requestedAt: row.requested_at ? new Date(String(row.requested_at)) : null,
  }));
}

/** Latest e-mails sent or waiting, newest first. */
export function listEmails(db: Database) {
  return db.select().from(emails).orderBy(desc(emails.createdAt)).limit(100);
}
