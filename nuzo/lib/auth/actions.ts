"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { routes } from "../routes";
import { safeRedirectPath } from "./safe-redirect";
import { endStaffSession } from "./staff-session";

function isGoogleConfigured(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

/** Starts the Google flow. Signing in for the first time creates the account. */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), routes.account);
  if (!isGoogleConfigured()) {
    // Without credentials Google shows a raw error page: stay on the site instead.
    console.error("[auth] Google sign-in is not configured: set AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET.");
    redirect(`${routes.signIn}?error=Configuration`);
  }
  await signIn("google", { redirectTo });
}

export async function signOutAction(): Promise<void> {
  await endStaffSession();
  await signOut({ redirectTo: routes.home });
}
