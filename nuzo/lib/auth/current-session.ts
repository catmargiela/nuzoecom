import "server-only";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { getStaffAccount } from "./staff-session";

/**
 * Who is signed in: a customer (Auth.js), or staff through their back office session. A
 * customer account opened on purpose wins. The only place that reads both: everything
 * else goes through it.
 */
export async function currentSession(): Promise<Session | null> {
  const [session, staff] = await Promise.all([auth(), getStaffAccount()]);
  if (session?.user?.email) return { ...session, user: { ...session.user, staff: staff !== null } };
  return staff && { user: { email: staff.email, name: staff.name, staff: true }, expires: staff.expires.toISOString() };
}
