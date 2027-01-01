import "server-only";
import { clientIp } from "./credentials";

/** Auth.js provider that opens the shop's session of a staff account (auth.ts). */
export const STAFF_PROVIDER = "staff";

const TIMEOUT_MS = 5_000;
/** The Go backend's cookie for a sign-in still waiting for its passkey (internal/staff/handler.go). */
const LOGIN_COOKIE = /^(?:__Host-)?nuzo_admin_login=([\w-]{20,100})(?:;|$)/;

/**
 * When the e-mail and password are those of a staff account, the back-office address that
 * goes on with the passkey; null otherwise. The password alone opens nothing there. The
 * token travels in the fragment, which browsers never send to a server, and works once.
 */
export async function staffHandoffUrl(email: string, password: string): Promise<string | null> {
  const api = process.env.STAFF_API_URL;
  const backOffice = process.env.ADMIN_URL;
  if (!api || !backOffice || !password || password.length > 200) return null;
  try {
    const response = await fetch(new URL("/api/admin/session", api), {
      method: "POST",
      // The backend limits attempts per visitor: without this they would all share our address.
      headers: { "Content-Type": "application/json", "X-Forwarded-For": await clientIp() },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const token = response.headers.getSetCookie().map((cookie) => LOGIN_COOKIE.exec(cookie)?.[1]).find(Boolean);
    return token ? `${new URL(backOffice).origin}/#connexion=${token}` : null;
  } catch (cause: unknown) {
    // Customers must be able to sign in while the back office is down.
    console.error("[staff-handoff] back office unreachable:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  }
}
