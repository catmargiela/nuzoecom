import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { registerCustomer } from "@/lib/account/register-customer";
import { checkPasswordSignIn } from "@/lib/auth/credentials";
import { routes } from "@/lib/routes";

declare module "next-auth" {
  interface Session {
    /** `staff`: this browser is signed in to the back office (lib/auth/current-session.ts). Only shows a link. */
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
      if (account) return { ...token, signedInAt: nowSeconds };
      const started = signedInAt(token.signedInAt);
      return started !== null && nowSeconds - started < SESSION_SECONDS ? token : null;
    },
  },
  events: {
    signIn: ({ user }) => registerCustomer(user.email),
  },
});
