import "server-only";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { customers, orderEvents, orders, productReviews, supportRequests } from "../db/schema";
import { formatPrice } from "../format";
import { routes } from "../routes";

export type AdminNotificationKind = "order" | "return" | "request" | "review";

export interface AdminNotification {
  readonly id: string;
  readonly kind: AdminNotificationKind;
  readonly title: string;
  readonly message: string;
  readonly href: string;
  readonly createdAt: Date;
  readonly unread: boolean;
}

const LIMIT = 50;

/** Before the admin has ever opened the page, only the last week counts as new. */
const FIRST_VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

async function seenAt(db: Database, adminEmail: string): Promise<Date> {
  const [row] = await db
    .select({ seen: customers.adminNotificationsSeenAt })
    .from(customers)
    .where(eq(customers.email, adminEmail));
  return row?.seen ?? new Date(Date.now() - FIRST_VISIT_WINDOW_MS);
}

function recentOrders(db: Database) {
  return db
    .select({ id: orders.id, number: orders.number, name: orders.customerName, total: orders.totalCents, createdAt: orders.createdAt })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(LIMIT);
}

function recentReturns(db: Database) {
  return db
    .select({ id: orderEvents.id, orderId: orders.id, number: orders.number, name: orders.customerName, createdAt: orderEvents.createdAt })
    .from(orderEvents)
    .innerJoin(orders, eq(orderEvents.orderId, orders.id))
    .where(eq(orderEvents.status, "return_requested"))
    .orderBy(desc(orderEvents.createdAt))
    .limit(LIMIT);
}

function recentRequests(db: Database) {
  return db
    .select({ id: supportRequests.id, subject: supportRequests.subject, createdAt: supportRequests.createdAt })
    .from(supportRequests)
    .orderBy(desc(supportRequests.createdAt))
    .limit(LIMIT);
}

function recentReviews(db: Database) {
  return db
    .select({ id: productReviews.id, rating: productReviews.rating, author: productReviews.authorName, createdAt: productReviews.createdAt })
    .from(productReviews)
    .orderBy(desc(productReviews.createdAt))
    .limit(LIMIT);
}

/** New orders, return requests, customer messages and reviews, newest first. */
export async function listAdminNotifications(db: Database, adminEmail: string): Promise<AdminNotification[]> {
  const [seen, newOrders, returns, requests, reviews] = await Promise.all([
    seenAt(db, adminEmail),
    recentOrders(db),
    recentReturns(db),
    recentRequests(db),
    recentReviews(db),
  ]);
  const unread = (date: Date): boolean => date > seen;
  const all: AdminNotification[] = [
    ...newOrders.map((order) => ({
      id: `order-${order.id}`,
      kind: "order" as const,
      title: `Nouvelle commande n° ${order.number}`,
      message: `${order.name} · ${formatPrice(order.total)}`,
      href: routes.adminOrder(order.id),
      createdAt: order.createdAt,
      unread: unread(order.createdAt),
    })),
    ...returns.map((event) => ({
      id: `return-${event.id}`,
      kind: "return" as const,
      title: `Demande de retour · commande n° ${event.number}`,
      message: event.name,
      href: routes.adminOrder(event.orderId),
      createdAt: event.createdAt,
      unread: unread(event.createdAt),
    })),
    ...requests.map((request) => ({
      id: `request-${request.id}`,
      kind: "request" as const,
      title: "Nouveau message client",
      message: request.subject,
      href: routes.adminSupport,
      createdAt: request.createdAt,
      unread: unread(request.createdAt),
    })),
    ...reviews.map((review) => ({
      id: `review-${review.id}`,
      kind: "review" as const,
      title: `Nouvel avis · ${review.rating}/5`,
      message: review.author,
      href: routes.adminReviews,
      createdAt: review.createdAt,
      unread: unread(review.createdAt),
    })),
  ];
  return all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, LIMIT);
}

/** Unread count for the back-office menu badge, in one round trip. */
export async function countUnreadAdminNotifications(db: Database, adminEmail: string): Promise<number> {
  const seen = await seenAt(db, adminEmail);
  const result = await db.execute(sql`
    SELECT
      (SELECT count(*) FROM ${orders} WHERE ${gt(orders.createdAt, seen)})
    + (SELECT count(*) FROM ${orderEvents} WHERE ${and(eq(orderEvents.status, "return_requested"), gt(orderEvents.createdAt, seen))})
    + (SELECT count(*) FROM ${supportRequests} WHERE ${gt(supportRequests.createdAt, seen)})
    + (SELECT count(*) FROM ${productReviews} WHERE ${gt(productReviews.createdAt, seen)}) AS unread
  `);
  return Number(result.rows[0]?.unread ?? 0) || 0;
}

/** Everything up to now counts as read. */
export async function markAdminNotificationsSeen(db: Database, adminEmail: string): Promise<void> {
  const now = new Date();
  await db
    .insert(customers)
    .values({ email: adminEmail, adminNotificationsSeenAt: now })
    .onConflictDoUpdate({ target: customers.email, set: { adminNotificationsSeenAt: now } });
}
