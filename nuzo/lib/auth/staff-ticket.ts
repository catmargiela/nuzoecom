import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Proof, from this server to itself, that the back office has just accepted a staff
 * password: Auth.js only opens a session from what its provider receives, and that
 * provider can be called by anyone. Never sent to the browser.
 */

const LIFETIME_MS = 30_000;

function signature(email: string, expires: number): Buffer | null {
  const secret = process.env.AUTH_SECRET;
  return secret ? createHmac("sha256", secret).update(`staff-ticket\0${email}\0${expires}`).digest() : null;
}

export function createStaffTicket(email: string, now = Date.now()): string | null {
  const expires = now + LIFETIME_MS;
  const signed = signature(email, expires);
  return signed && `${expires}.${signed.toString("hex")}`;
}

export function isStaffTicket(email: string, ticket: unknown, now = Date.now()): boolean {
  const [, time, hex] = (typeof ticket === "string" && /^(\d{13})\.([0-9a-f]{64})$/.exec(ticket)) || [];
  if (!time || !hex) return false;
  const expires = Number(time);
  const expected = signature(email, expires);
  return expected !== null && now < expires && expires <= now + LIFETIME_MS && timingSafeEqual(expected, Buffer.from(hex, "hex"));
}
