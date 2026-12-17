import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { loyaltyEntries, orders, type LoyaltyReason } from "../db/schema";
import { COUNTED_ENTRY } from "./active";

export interface LoyaltyEntry {
  readonly id: number;
  readonly points: number;
  readonly reason: LoyaltyReason;
  readonly orderNumber: number | null;
  /** Reward reserved for a payment page still open (no order yet). */
  readonly pending: boolean;
  readonly createdAt: Date;
}

/** Current points of an account: the sum of its ledger, read fresh. */
export async function getLoyaltyBalance(db: Database, email: string): Promise<number> {
  const [row] = await db
    .select({ balance: sql<string>`coalesce(sum(${loyaltyEntries.points}), 0)` })
    .from(loyaltyEntries)
    .where(and(eq(loyaltyEntries.accountEmail, email), COUNTED_ENTRY));
  return Number(row?.balance ?? 0);
}

/** Latest points moves of an account, newest first, with the order number when there is one. */
export async function listLoyaltyEntries(db: Database, email: string, limit = 50): Promise<LoyaltyEntry[]> {
  return db
    .select({
      id: loyaltyEntries.id,
      points: loyaltyEntries.points,
      reason: loyaltyEntries.reason,
      orderNumber: orders.number,
      pending: sql<boolean>`${loyaltyEntries.orderId} IS NULL AND ${loyaltyEntries.expiresAt} IS NOT NULL`,
      createdAt: loyaltyEntries.createdAt,
    })
    .from(loyaltyEntries)
    .leftJoin(orders, eq(orders.id, loyaltyEntries.orderId))
    .where(and(eq(loyaltyEntries.accountEmail, email), COUNTED_ENTRY))
    .orderBy(desc(loyaltyEntries.createdAt), desc(loyaltyEntries.id))
    .limit(limit);
}
