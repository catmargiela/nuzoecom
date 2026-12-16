import "server-only";
import { notFound } from "next/navigation";
import { getSession } from "../auth/session";
import { normaliseEmail, sessionEmail } from "../auth/session-email";
import { SITE } from "../site";

/**
 * Back-office accounts: the shop's own Google account (SITE.email), plus any extra
 * e-mails listed in ADMIN_EMAILS (comma-separated).
 */
function adminEmails(): ReadonlySet<string> {
  const list = [SITE.email, ...(process.env.ADMIN_EMAILS ?? "").split(",")].map((email) => normaliseEmail(email));
  return new Set(list.filter((email): email is string => email !== null));
}

export function isAdmin(email: string | null): email is string {
  return email !== null && adminEmails().has(email);
}

/**
 * For back-office pages and the back-office layout: the admin's e-mail, or the
 * "not found" page for everyone else. Call inside <Suspense>.
 */
export async function requireAdmin(): Promise<string> {
  const email = normaliseEmail((await getSession())?.user?.email);
  if (!isAdmin(email)) notFound();
  return email;
}

/** For back-office server actions (public endpoints): the admin's e-mail, or null. */
export async function adminFromSession(): Promise<string | null> {
  const email = await sessionEmail();
  return isAdmin(email) ? email : null;
}
