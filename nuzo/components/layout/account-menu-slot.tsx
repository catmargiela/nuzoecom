import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { AccountMenu } from "./account-menu";

/** Reads the session at request time, so the menu knows whether to offer sign-in. */
async function SignedAccountMenu() {
  const session = await getSession();
  const user = session?.user;
  if (!user?.email) return <AccountMenu viewer={null} />;
  return <AccountMenu viewer={{ firstName: user.name?.trim().split(/\s+/)[0] || null }} />;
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
