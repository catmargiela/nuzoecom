import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { registerCustomer } from "@/lib/account/register-customer";
import { checkPasswordSignIn, checkStaffSignIn } from "@/lib/auth/credentials";
import { STAFF_PROVIDER } from "@/lib/auth/staff-handoff";
import { routes } from "@/lib/routes";

declare module "next-auth" {
  interface Session {
    /** `staff`: signed in with a back office password. Only shows a link: it opens nothing there. */
    user?: DefaultSession["user"] & { staff?: boolean };
  }
}

/** Security: a sign-in lasts 5 hours at most, active or not; then the customer signs in again. */
const SESSION_HOURS = 5;
const SESSION_SECONDS = SESSION_HOURS * 60 * 60;

function signedInAt(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Auth.js: Google, or e-mail and password. No database yet: the session lives in an
 * encrypted cookie (JWT). Google credentials and AUTH_SECRET come from the
 * environment (AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, AUTH_SECRET).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google,
    // E-mail and password, for customers without Google. Accounts are confirmed by e-mail first.
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: (credentials) => checkPasswordSignIn(credentials.email, credentials.password),
    }),
    // Staff, once the back office has accepted their password: only this server can make the ticket.
    Credentials({
      id: STAFF_PROVIDER,
      credentials: { email: {}, ticket: {} },
      authorize: (credentials) => checkStaffSignIn(credentials.email, credentials.ticket),
    }),
  ],
  // maxAge alone slides with every visit: the jwt callback below caps it from the sign-in.
  session: { strategy: "jwt", maxAge: SESSION_SECONDS },
  pages: { signIn: routes.signIn, error: routes.signIn },
  callbacks: {
    // Orders are matched to accounts by e-mail: only accept addresses Google has verified.
    // Password accounts were confirmed by e-mail before authorize lets them in.
    signIn: ({ account, profile }) => account?.type === "credentials" || profile?.email_verified === true,
    // Returning null ends the session (Auth.js clears the cookie).
    jwt: ({ token, account }) => {
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (account) return { ...token, signedInAt: nowSeconds, staff: account.provider === STAFF_PROVIDER };
      const started = signedInAt(token.signedInAt);
      return started !== null && nowSeconds - started < SESSION_SECONDS ? token : null;
    },
    session: ({ session, token }) => ({ ...session, user: { ...session.user, staff: token.staff === true } }),
  },
  events: {
    signIn: ({ user }) => registerCustomer(user.email),
  },
});
