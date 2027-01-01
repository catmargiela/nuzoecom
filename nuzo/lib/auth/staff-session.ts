import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../db/client";

/*
 * Staff have one session for the back office and the shop. Once their passkey is accepted,
 * the Go backend sets this cookie for the whole domain (internal/staff/shop.go) and keeps
 * its SHA-256 with the session: both start, last and end together.
 */

/** Over HTTPS, only the prefixed cookie counts: a page in plain HTTP cannot have set it. */
const cookieName = (): string => (process.env.SITE_URL?.startsWith("https:") ? "__Secure-nuzo_staff" : "nuzo_staff");
const TOKEN = /^[\w-]{43}$/;

export interface StaffAccount {
  readonly email: string;
  readonly name: string;
  readonly expires: Date;
}

async function tokenHash(): Promise<Buffer | null> {
  const token = (await cookies()).get(cookieName())?.value;
  return token && TOKEN.test(token) ? createHash("sha256").update(token).digest() : null;
}

/** The staff account signed in to the back office in this browser, or null. */
export async function getStaffAccount(): Promise<StaffAccount | null> {
  const hash = await tokenHash();
  const db = getDb();
  if (!hash || !db) return null;
  try {
    const { rows } = await db.execute<{ email: string; name: string; expires: string }>(sql`
      SELECT u.email, u.name, s.expires_at::text AS expires
      FROM staff_sessions s JOIN staff_users u ON u.id = s.staff_id
      WHERE s.shop_token_hash = ${hash} AND s.expires_at > now() AND NOT u.disabled`);
    const [row] = rows;
    return row ? { email: row.email, name: row.name, expires: new Date(row.expires) } : null;
  } catch (cause: unknown) {
    console.error("[staff-session] Not read:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  }
}

/** Signing out of the shop signs out of the back office too. */
export async function endStaffSession(): Promise<void> {
  const hash = await tokenHash();
  const db = getDb();
  if (hash && db) await db.execute(sql`DELETE FROM staff_sessions WHERE shop_token_hash = ${hash}`);
}
