import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "../auth/session";
import { normaliseEmail } from "../auth/session-email";
import { routes } from "../routes";

export interface Account {
  /** Lowercased Google e-mail: the key of every account row. */
  readonly email: string;
  readonly name: string | null;
}

/**
 * The signed-in customer, or a redirect to the sign-in page that comes back to `returnTo`.
 * Reads the session at request time: call it only inside a <Suspense> boundary.
 */
export async function requireAccount(returnTo: string): Promise<Account> {
  const session = await getSession();
  const email = normaliseEmail(session?.user?.email);
  if (!email) redirect(`${routes.signIn}?callbackUrl=${encodeURIComponent(returnTo)}`);
  return { email, name: session?.user?.name?.trim() || null };
}
