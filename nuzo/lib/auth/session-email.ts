import "server-only";
import { currentSession } from "./current-session";

/**
 * E-mail of the signed-in account, normalised the same way everywhere it is
 * written or compared (orders, addresses, messages). For server actions and
 * route handlers; pages go through requireAccount (lib/account/session.ts).
 */
export async function sessionEmail(): Promise<string | null> {
  return normaliseEmail((await currentSession())?.user?.email);
}

export function normaliseEmail(email: string | null | undefined): string | null {
  return email?.trim().toLowerCase() || null;
}
