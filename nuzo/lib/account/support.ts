import "server-only";
import { and, count, desc, eq, gt } from "drizzle-orm";
import type { Database } from "../db/client";
import { supportRequests } from "../db/schema";

export const SUPPORT_SUBJECTS = ["Une commande", "Un retour ou un remboursement", "Un produit", "Autre chose"] as const;
export type SupportSubject = (typeof SUPPORT_SUBJECTS)[number];

export type SupportRequest = typeof supportRequests.$inferSelect;

export function listSupportRequests(db: Database, accountEmail: string): Promise<SupportRequest[]> {
  return db
    .select()
    .from(supportRequests)
    .where(eq(supportRequests.accountEmail, accountEmail))
    .orderBy(desc(supportRequests.createdAt))
    .limit(50);
}

/** Requests sent by the account in the last 24 hours, to cap abuse. */
export async function countRecentRequests(db: Database, accountEmail: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ total: count() })
    .from(supportRequests)
    .where(and(eq(supportRequests.accountEmail, accountEmail), gt(supportRequests.createdAt, since)));
  return row?.total ?? 0;
}
