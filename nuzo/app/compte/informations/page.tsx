import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AccountCard, AccountSkeleton, AccountTitle } from "@/components/account/account-ui";
import { ProfileForm, type ProfileValues } from "@/components/account/profile-form";
import { getProfile, isProfileComplete, type Profile } from "@/lib/account/profile";
import { requireAccount } from "@/lib/account/session";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes informations", robots: { index: false } };

type Props = PageProps<"/compte/informations">;

/** Saved values, or Google's name as a first suggestion before the form was ever saved. */
function formValues(profile: Profile | null, googleName: string | null): ProfileValues {
  if (profile?.completedAt) {
    return {
      firstName: profile.firstName ?? "",
      lastName: profile.lastName ?? "",
      birthDate: profile.birthDate ?? "",
      gender: profile.gender === "unspecified" ? "" : (profile.gender ?? ""),
    };
  }
  const [first = "", ...rest] = googleName?.trim().split(/\s+/) ?? [];
  return { firstName: first, lastName: rest.join(" "), birthDate: "", gender: "" };
}

async function ProfileContent({ searchParams }: Pick<Props, "searchParams">) {
  const account = await requireAccount(routes.profile);
  const params = await searchParams;
  const welcome = params.bienvenue === "1";
  const next = safeRedirectPath(params.callbackUrl, routes.account);
  const db = getDb();
  if (!db) {
    return (
      <>
        <AccountTitle>Mon profil</AccountTitle>
        <DatabaseUnavailable />
      </>
    );
  }
  const profile = await getProfile(db, account.email);
  const asking = welcome || !isProfileComplete(profile);
  return (
    <>
      <AccountTitle lead={asking ? "Bienvenue ! Quelques informations pour personnaliser votre espace." : undefined}>
        Mon profil
      </AccountTitle>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <AccountCard title="Mes informations">
          <ProfileForm values={formValues(profile, account.name)} welcome={asking} next={next} />
        </AccountCard>
        <div className="space-y-6">
          <AccountCard title="E-mail du compte">
            <p className="wrap-anywhere">{account.email}</p>
            <p className="mt-1 text-sm text-ink-soft">Il sert à vous connecter et à recevoir le suivi de vos commandes.</p>
          </AccountCard>
          {asking ? null : (
            <AccountCard title="Mes adresses" link={{ href: routes.addresses, label: "Gérer" }}>
              <p className="text-ink-soft">Vos adresses de livraison enregistrées, proposées à chaque commande.</p>
            </AccountCard>
          )}
        </div>
      </div>
    </>
  );
}

export default function ProfilePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<AccountSkeleton className="h-96" />}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
