import { createContext, use } from "react";
import type { StaffUser } from "../lib/types";

export interface Session {
  readonly user: StaffUser;
  readonly signOut: () => Promise<void>;
  /** Short confirmation at the bottom of the screen. */
  readonly notify: (message: string) => void;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error("useSession is only for pages behind the sign-in");
  return session;
}
