import type { Metadata } from "next";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { ProfileForm, type ProfileValues } from "@/components/account/profile-form";
import { getProfile, type Profile } from "@/lib/account/profile";
import { requireAccount } from "@/lib/account/session";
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
      gender: profile.gender ?? "",
      declined: [
        ...(profile.firstName ? [] : ["firstName" as const]),
        ...(profile.lastName ? [] : ["lastName" as const]),
        ...(profile.birthDate ? [] : ["birthDate" as const]),
      ],
    };
  }
  const [first = "", ...rest] = googleName?.trim().split(/\s+/) ?? [];
  return { firstName: first, lastName: rest.join(" "), birthDate: "", gender: "", declined: [] };
}

async function ProfileContent({ searchParams }: Pick<Props, "searchParams">) {
  const account = await requireAccount(routes.profile);
  const welcome = (await searchParams).bienvenue === "1";
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const profile = await getProfile(db, account.email);
  return (
    <>
      {welcome || !profile?.completedAt ? (
        <p className="mb-8 max-w-xl text-lg text-ink-soft">
          Bienvenue ! Quelques informations pour personnaliser votre espace. Chacune est facultative :
          cochez « Je préfère ne pas préciser » si vous ne souhaitez pas la donner.
        </p>
      ) : null}
      <p className="mb-6 text-ink-soft">E-mail du compte : {account.email}</p>
      <ProfileForm values={formValues(profile, account.name)} welcome={welcome || !profile?.completedAt} />
    </>
  );
}

export default function ProfilePage({ searchParams }: Props) {
  return (
    <section>
      <h2 className="mb-8 font-display text-4xl italic">Mes informations</h2>
      <Suspense fallback={<div className="h-96 max-w-xl animate-pulse rounded-[4px] bg-shell/60" />}>
        <ProfileContent searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
