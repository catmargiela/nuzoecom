import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { registerCustomer } from "@/lib/account/register-customer";
import { routes } from "@/lib/routes";

/** Security: a sign-in lasts 5 hours at most, active or not; then the customer signs in again. */
const SESSION_HOURS = 5;
const SESSION_SECONDS = SESSION_HOURS * 60 * 60;

function signedInAt(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Auth.js, Google only for now. No database yet: the session lives in an
 * encrypted cookie (JWT). Google credentials and AUTH_SECRET come from the
 * environment (AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, AUTH_SECRET).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  // maxAge alone slides with every visit: the jwt callback below caps it from the sign-in.
  session: { strategy: "jwt", maxAge: SESSION_SECONDS },
  pages: { signIn: routes.signIn, error: routes.signIn },
  callbacks: {
    // Orders are matched to accounts by e-mail: only accept addresses Google has verified.
    signIn: ({ profile }) => profile?.email_verified === true,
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
