import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { Database } from "../db/client";
import { customers, orderEvents, orders, supportRequests } from "../db/schema";
import { STATUS_NOTIFICATIONS } from "../orders/status";
import { routes } from "../routes";

export interface Notification {
  readonly id: string;
  readonly title: string;
  readonly message: string;
  readonly href: string;
  readonly createdAt: Date;
  readonly unread: boolean;
}

const LIMIT = 50;

async function seenAt(db: Database, accountEmail: string): Promise<Date | null> {
  const [row] = await db
    .select({ seen: customers.notificationsSeenAt })
    .from(customers)
    .where(eq(customers.email, accountEmail));
  return row?.seen ?? null;
}

/** Order status changes and replies from the shop, newest first. */
export async function listNotifications(db: Database, accountEmail: string): Promise<Notification[]> {
  const [seen, events, replies] = await Promise.all([
    seenAt(db, accountEmail),
    db
      .select({ id: orderEvents.id, status: orderEvents.status, createdAt: orderEvents.createdAt, orderId: orders.id, number: orders.number })
      .from(orderEvents)
      .innerJoin(orders, eq(orderEvents.orderId, orders.id))
      .where(eq(orders.accountEmail, accountEmail))
      .orderBy(desc(orderEvents.createdAt))
      .limit(LIMIT),
    db
      .select({ id: supportRequests.id, subject: supportRequests.subject, repliedAt: supportRequests.repliedAt })
      .from(supportRequests)
      .where(and(eq(supportRequests.accountEmail, accountEmail), isNotNull(supportRequests.repliedAt)))
      .orderBy(desc(supportRequests.repliedAt))
      .limit(LIMIT),
  ]);
  const isUnread = (date: Date): boolean => !seen || date > seen;
  const fromEvents = events.map((event) => ({
    id: event.id,
    title: `Commande n° ${event.number}`,
    message: STATUS_NOTIFICATIONS[event.status],
    href: routes.order(event.orderId),
    createdAt: event.createdAt,
    unread: isUnread(event.createdAt),
  }));
  const fromReplies = replies.flatMap((reply) =>
    reply.repliedAt
      ? [{ id: reply.id, title: "Réponse du service client", message: reply.subject, href: routes.contact, createdAt: reply.repliedAt, unread: isUnread(reply.repliedAt) }]
      : [],
  );
  return [...fromEvents, ...fromReplies].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, LIMIT);
}

/** Everything up to now counts as read. */
export async function markNotificationsSeen(db: Database, accountEmail: string): Promise<void> {
  const now = new Date();
  await db
    .insert(customers)
    .values({ email: accountEmail, notificationsSeenAt: now })
    .onConflictDoUpdate({ target: customers.email, set: { notificationsSeenAt: now } });
}
