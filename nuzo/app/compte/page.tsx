import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountHome } from "@/components/account/account-home";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountSkeleton } from "@/components/account/account-ui";
import { AccountWelcome } from "@/components/account/account-welcome";
import { ButtonLink } from "@/components/ui/button";
import { getAccountDashboard } from "@/lib/account/dashboard";
import { getProfile, isProfileComplete } from "@/lib/account/profile";
import { requireAccount } from "@/lib/account/session";
import { isAdmin } from "@/lib/admin/session";
import { getLiveProducts } from "@/lib/catalog/live";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mon espace", robots: { index: false } };

const ADMIN_LINK = (
  <ButtonLink href={routes.admin} variant="outline" className="bg-ivory/70">
    Ouvrir le back-office
  </ButtonLink>
);

async function Home() {
  const account = await requireAccount(routes.account);
  const adminLink = isAdmin(account.email) ? ADMIN_LINK : null;
  const sessionFirstName = account.name?.split(/\s+/)[0];
  const db = getDb();
  if (!db) {
    return (
      <div className="space-y-5">
        <AccountWelcome firstName={sessionFirstName} message="Bienvenue dans votre espace." actions={adminLink} />
        <DatabaseUnavailable />
      </div>
    );
  }
  const profile = await getProfile(db, account.email);
  // First visit to the account, or a profile with a gap: the profile comes first.
  if (!isProfileComplete(profile)) redirect(`${routes.profile}?bienvenue=1`);
  const [data, products] = await Promise.all([getAccountDashboard(db, account.email), getLiveProducts()]);

  return (
    <div className="space-y-5">
      <AccountWelcome
        firstName={profile?.firstName ?? sessionFirstName}
        message={data.latestOrder ? "Vos commandes et vos informations au même endroit." : "Bienvenue dans votre espace."}
        actions={adminLink}
      />
      <AccountHome
        data={data}
        products={products}
        fullName={[profile?.firstName, profile?.lastName].filter(Boolean).join(" ")}
        email={account.email}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton className="h-[32rem]" />}>
      <Home />
    </Suspense>
  );
}
