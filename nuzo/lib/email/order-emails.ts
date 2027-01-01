import "server-only";
import { eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { orderItems, orders } from "../db/schema";
import { readSettings } from "../settings/read";
import { queueEmails } from "./outbox";
import { adminNewOrderEmail, orderConfirmationEmail } from "./templates";

/**
 * Queues the shop alert and the customer confirmation of a paid order. Safe to call
 * again for the same order (webhook retries): each e-mail is stored once.
 */
export async function queueNewOrderEmails(db: Database, stripeSessionId: string): Promise<void> {
  const [order] = await db.select().from(orders).where(eq(orders.stripeSessionId, stripeSessionId));
  if (!order) return;
  const items = await db
    .select({ name: orderItems.name, unitCents: orderItems.unitCents, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  const settings = await readSettings(db);
  await queueEmails(db, [adminNewOrderEmail(order, items, settings), orderConfirmationEmail(order, items, settings)]);
}
