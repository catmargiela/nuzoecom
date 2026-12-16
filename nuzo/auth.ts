import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { registerCustomer } from "@/lib/account/register-customer";
import { routes } from "@/lib/routes";

/**
 * Auth.js, Google only for now. No database yet: the session lives in an
 * encrypted cookie (JWT). Google credentials and AUTH_SECRET come from the
 * environment (AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, AUTH_SECRET).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: routes.signIn, error: routes.signIn },
  callbacks: {
    // Orders are matched to accounts by e-mail: only accept addresses Google has verified.
    signIn: ({ profile }) => profile?.email_verified === true,
  },
  events: {
    signIn: ({ user }) => registerCustomer(user.email),
  },
});
