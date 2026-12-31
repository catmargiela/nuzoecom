import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountHome } from "@/components/account/account-home";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { ButtonLink } from "@/components/ui/button";
import { getPreferredAddress } from "@/lib/account/addresses";
import { getProfile, isProfileComplete } from "@/lib/account/profile";
import { requireAccount } from "@/lib/account/session";
import { isAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { getLoyaltyBalance } from "@/lib/loyalty/queries";
import { listOrders } from "@/lib/orders/queries";
import { ORDER_FILTERS } from "@/lib/orders/status";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mon espace", robots: { index: false } };

interface GreetingProps {
  firstName?: string | null;
  admin: boolean;
}

function Greeting({ firstName, admin }: GreetingProps) {
  return (
    <AccountTitle
      actions={
        admin ? (
          <ButtonLink href={routes.admin} variant="outline">
            Ouvrir le back-office
          </ButtonLink>
        ) : null
      }
    >
      Bonjour{firstName ? ` ${firstName}` : ""}
    </AccountTitle>
  );
}

async function Home() {
  const account = await requireAccount(routes.account);
  const admin = isAdmin(account.email);
  const sessionFirstName = account.name?.split(/\s+/)[0];
  const db = getDb();
  if (!db) {
    return (
      <>
        <Greeting firstName={sessionFirstName} admin={admin} />
        <DatabaseUnavailable />
      </>
    );
  }
  const profile = await getProfile(db, account.email);
  // First visit to the account, or a profile with a gap: the profile comes first.
  if (!isProfileComplete(profile)) redirect(`${routes.profile}?bienvenue=1`);
  const [[latestOrder], balance, address] = await Promise.all([
    listOrders(db, account.email, ORDER_FILTERS[0], 1),
    getLoyaltyBalance(db, account.email),
    getPreferredAddress(db, account.email),
  ]);

  return (
    <>
      <Greeting firstName={profile?.firstName ?? sessionFirstName} admin={admin} />
      <AccountHome
        latestOrder={latestOrder ?? null}
        balance={balance}
        fullName={[profile?.firstName, profile?.lastName].filter(Boolean).join(" ")}
        email={account.email}
        address={address}
      />
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton className="h-[32rem]" />}>
      <Home />
    </Suspense>
  );
}
