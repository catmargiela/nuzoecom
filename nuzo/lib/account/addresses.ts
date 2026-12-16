import "server-only";
import { and, asc, count, desc, eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { addresses } from "../db/schema";

/** A customer keeps at most this many addresses. */
export const MAX_ADDRESSES = 10;

export type SavedAddress = typeof addresses.$inferSelect;

/** The customer's addresses, default first. */
export function listAddresses(db: Database, accountEmail: string): Promise<SavedAddress[]> {
  return db
    .select()
    .from(addresses)
    .where(eq(addresses.accountEmail, accountEmail))
    .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
}

/** The default address, or the oldest one when none is marked. */
export async function getPreferredAddress(db: Database, accountEmail: string): Promise<SavedAddress | null> {
  const [first] = await listAddresses(db, accountEmail);
  return first ?? null;
}

export async function countAddresses(db: Database, accountEmail: string): Promise<number> {
  const [row] = await db.select({ total: count() }).from(addresses).where(eq(addresses.accountEmail, accountEmail));
  return row?.total ?? 0;
}

/** Ownership filter: an address id only matches when it belongs to the account. */
export function ownedAddress(accountEmail: string, id: string) {
  return and(eq(addresses.id, id), eq(addresses.accountEmail, accountEmail));
}
