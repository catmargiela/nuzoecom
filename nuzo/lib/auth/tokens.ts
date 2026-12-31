import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { authTokens, type AuthTokenPurpose } from "../db/schema";

const LIFETIME_HOURS: Readonly<Record<AuthTokenPurpose, number>> = { verify_email: 24, reset_password: 1 };

const hashOf = (token: string): string => createHash("sha256").update(token).digest("hex");

const isTokenShaped = (token: unknown): token is string =>
  typeof token === "string" && token.length >= 20 && token.length <= 100;

/** A one-time token for an e-mail link; earlier unused ones of the same kind stop working. */
export async function createAuthToken(db: Database, email: string, purpose: AuthTokenPurpose): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: sql`now()` })
      .where(and(eq(authTokens.email, email), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt)));
    await tx.insert(authTokens).values({
      tokenHash: hashOf(token),
      email,
      purpose,
      expiresAt: sql`now() + make_interval(hours => ${LIFETIME_HOURS[purpose]})`,
    });
  });
  return token;
}

function validToken(token: string, purpose: AuthTokenPurpose) {
  return and(
    eq(authTokens.tokenHash, hashOf(token)),
    eq(authTokens.purpose, purpose),
    isNull(authTokens.usedAt),
    gt(authTokens.expiresAt, sql`now()`),
  );
}

/** The e-mail a still-valid token belongs to, without using it up. */
export async function peekAuthToken(db: Database, token: unknown, purpose: AuthTokenPurpose): Promise<string | null> {
  if (!isTokenShaped(token)) return null;
  const [row] = await db.select({ email: authTokens.email }).from(authTokens).where(validToken(token, purpose));
  return row?.email ?? null;
}

/** Uses the token up (once, even under concurrent requests) and returns its e-mail. */
export async function consumeAuthToken(db: Database, token: unknown, purpose: AuthTokenPurpose): Promise<string | null> {
  if (!isTokenShaped(token)) return null;
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: sql`now()` })
    .where(validToken(token, purpose))
    .returning({ email: authTokens.email });
  return row?.email ?? null;
}
