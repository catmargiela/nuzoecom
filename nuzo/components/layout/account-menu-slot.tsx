import { createHash } from "node:crypto";
import { Suspense } from "react";
import { AccountSync } from "@/components/account/account-sync";
import { ForgetExpiredAccount } from "@/components/account/forget-expired-account";
import { RecheckSession } from "@/components/account/recheck-session";
import { getProfile } from "@/lib/account/profile";
import { getDb } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";
import { AccountMenu } from "./account-menu";

/** The name of the profile: the session keeps the one known at sign-in, which may be none. */
async function savedFirstName(email: string): Promise<string | null> {
  const db = getDb();
  if (!db) return null;
  const profile = await getProfile(db, email).catch((cause: unknown) => {
    console.error("[account-menu] Profile unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  });
  return profile?.firstName ?? null;
}

/** Reads the session at request time, so the menu knows whether to offer sign-in. */
async function SignedAccountMenu() {
  const session = await getSession();
  const user = session?.user;
  if (!user?.email) {
    return (
      <>
        <AccountMenu viewer={null} />
        <ForgetExpiredAccount />
        <RecheckSession />
      </>
    );
  }
  const email = user.email.trim().toLowerCase();
  const firstName = (await savedFirstName(email)) ?? (user.name?.trim().split(/\s+/)[0] || null);
  // Opaque id of the account for this browser's storage: never the e-mail itself.
  const accountKey = createHash("sha256").update(email).digest("hex").slice(0, 24);
  return (
    <>
      <AccountMenu viewer={{ firstName, backOfficeUrl: user.staff ? (process.env.ADMIN_URL ?? null) : null }} />
      {user.staff ? <RecheckSession /> : null}
      <AccountSync key={accountKey} accountKey={accountKey} />
    </>
  );
}

/**
 * The header's account icon. While the session is being read, the menu shows only
 * what fits everyone (no sign-in link, no sign-out button).
 */
export function AccountMenuSlot() {
  return (
    <Suspense fallback={<AccountMenu viewer={undefined} />}>
      <SignedAccountMenu />
    </Suspense>
  );
}
