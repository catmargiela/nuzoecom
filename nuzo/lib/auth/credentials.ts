import "server-only";
import { eq, isNull, sql } from "drizzle-orm";
import { headers } from "next/headers";
import type { Database } from "../db/client";
import { getDb } from "../db/client";
import { customers, passwordCredentials } from "../db/schema";
import { claimRateLimit } from "../rate-limit";
import { hashPassword, spendPasswordCheck, verifyPassword } from "./password";
import { normaliseEmail } from "./session-email";
import { isStaffTicket } from "./staff-ticket";

/** Plain addresses only: no commas, brackets or quotes a mailer could read as a list. */
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
/** Wrong passwords tried on one account per hour before it waits. */
const MAX_SIGN_IN_ATTEMPTS = 10;
/** Sign-in attempts per visitor and hour, whatever the accounts tried. */
const MAX_SIGN_IN_PER_IP = 30;

/** A lowercased, plausible e-mail address, or null. */
export function parseEmail(raw: unknown): string | null {
  const email = typeof raw === "string" ? normaliseEmail(raw) : null;
  return email && email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? email : null;
}

/** First address of X-Forwarded-For (set by our own proxy, which drops what the visitor sent), for per-visitor limits. */
export async function clientIp(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim().slice(0, 64) || "unknown";
}

export function findCredential(db: Database, email: string) {
  return db
    .select()
    .from(passwordCredentials)
    .where(eq(passwordCredentials.email, email))
    .then((rows) => rows[0] ?? null);
}

/**
 * Creates or replaces the password; `verified` when an e-mail link proved the address.
 * An unverified write never replaces a confirmed password, even if the confirmation
 * lands while it runs: false is returned then.
 */
export async function storePassword(db: Database, email: string, password: string, verified: boolean): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  const verifiedAt = verified ? sql`now()` : null;
  const written = await db
    .insert(passwordCredentials)
    .values({ email, passwordHash, emailVerifiedAt: verifiedAt })
    .onConflictDoUpdate({
      target: passwordCredentials.email,
      set: { passwordHash, updatedAt: sql`now()`, ...(verified ? { emailVerifiedAt: verifiedAt } : {}) },
      ...(verified ? {} : { setWhere: isNull(passwordCredentials.emailVerifiedAt) }),
    })
    .returning({ email: passwordCredentials.email });
  return written.length > 0;
}

export interface PasswordUser {
  readonly email: string;
  readonly name: string | null;
}

/**
 * Auth.js `authorize`: the account when the e-mail is confirmed and the password
 * matches, null otherwise (never says which). Attempts are capped per account.
 */
export async function checkPasswordSignIn(rawEmail: unknown, password: unknown): Promise<PasswordUser | null> {
  const email = parseEmail(rawEmail);
  const db = getDb();
  if (!email || !db || typeof password !== "string" || password.length > 200) return null;
  if (!(await claimRateLimit(db, `signin-ip:${await clientIp()}`, MAX_SIGN_IN_PER_IP))) return null;
  if (!(await claimRateLimit(db, `signin:${email}`, MAX_SIGN_IN_ATTEMPTS))) return null;
  const credential = await findCredential(db, email);
  if (!credential) {
    await spendPasswordCheck(password);
    return null;
  }
  const valid = await verifyPassword(password, credential.passwordHash);
  if (!valid || !credential.emailVerifiedAt) return null;
  return passwordUser(db, email);
}

async function passwordUser(db: Database, email: string): Promise<PasswordUser> {
  const [profile] = await db.select({ firstName: customers.firstName }).from(customers).where(eq(customers.email, email));
  return { email, name: profile?.firstName ?? null };
}

/** Auth.js `authorize` for staff: their password was checked by the back office, the ticket says so. */
export async function checkStaffSignIn(rawEmail: unknown, ticket: unknown): Promise<PasswordUser | null> {
  const email = parseEmail(rawEmail);
  const db = getDb();
  return email && db && isStaffTicket(email, ticket) ? passwordUser(db, email) : null;
}
