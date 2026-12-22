import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/account-forms";
import { AuthPage, FieldsPlaceholder } from "@/components/auth/auth-page";
import { MissingToken, tokenFrom } from "@/components/auth/token-panel";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  robots: { index: false },
};

type Props = PageProps<"/mot-de-passe-oublie/nouveau">;

async function ResetPanel({ searchParams }: Pick<Props, "searchParams">) {
  const token = tokenFrom(await searchParams);
  if (!token) return <MissingToken retryHref={routes.forgotPassword} retryLabel="Demander un nouveau lien" />;
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({ searchParams }: Props) {
  return (
    <AuthPage eyebrow="Mon compte" title="Nouveau mot de passe" intro="Choisissez votre nouveau mot de passe.">
      <Suspense fallback={<FieldsPlaceholder />}>
        <ResetPanel searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
