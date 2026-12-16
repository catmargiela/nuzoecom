import "server-only";
import { normaliseEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { customers } from "../db/schema";

/**
 * Records a customer on every sign-in so the back office lists accounts that never
 * ordered yet. Never blocks sign-in: a database hiccup is logged without personal data.
 */
export async function registerCustomer(rawEmail: string | null | undefined): Promise<void> {
  const email = normaliseEmail(rawEmail);
  const db = getDb();
  if (!email || !db) return;
  try {
    await db.insert(customers).values({ email }).onConflictDoNothing();
  } catch (cause: unknown) {
    console.error("[auth] Customer not recorded:", cause instanceof Error ? cause.name : "unknown error");
  }
}
