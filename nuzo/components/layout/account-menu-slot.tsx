import { createHash } from "node:crypto";
import { Suspense } from "react";
import { AccountSync } from "@/components/account/account-sync";
import { ForgetExpiredAccount } from "@/components/account/forget-expired-account";
import { getSession } from "@/lib/auth/session";
import { AccountMenu } from "./account-menu";
import { AccountPoints } from "./account-points";

/** Reads the session at request time, so the menu knows whether to offer sign-in. */
async function SignedAccountMenu() {
  const session = await getSession();
  const user = session?.user;
  if (!user?.email) {
    return (
      <>
        <AccountMenu viewer={null} />
        <ForgetExpiredAccount />
      </>
    );
  }
  // Opaque id of the account for this browser's storage: never the e-mail itself.
  const accountKey = createHash("sha256").update(user.email.trim().toLowerCase()).digest("hex").slice(0, 24);
  return (
    <>
      <AccountMenu
        viewer={{ firstName: user.name?.trim().split(/\s+/)[0] || null }}
        points={
          <Suspense fallback={<span className="block text-ink-soft">Mes points…</span>}>
            <AccountPoints email={user.email} />
          </Suspense>
        }
      />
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
