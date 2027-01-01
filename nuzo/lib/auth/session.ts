import "server-only";
import { io } from "next/cache";
import type { Session } from "next-auth";
import { currentSession } from "./current-session";

/**
 * The visitor's session, read at request time. Auth.js draws random values
 * before it reads the cookies, which Cache Components refuses while
 * prerendering: io() keeps this read out of the static shell.
 * Call it only inside a <Suspense> boundary.
 */
export async function getSession(): Promise<Session | null> {
  await io();
  return currentSession();
}
