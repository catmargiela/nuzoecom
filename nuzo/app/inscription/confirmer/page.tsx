import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmEmailForm } from "@/components/auth/account-forms";
import { AuthPage, FieldsPlaceholder } from "@/components/auth/auth-page";
import { MissingToken, tokenFrom } from "@/components/auth/token-panel";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Confirmer mon compte",
  robots: { index: false },
};

type Props = PageProps<"/inscription/confirmer">;

/** Opening the link changes nothing: the account opens only when the form is sent. */
async function ConfirmPanel({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const token = tokenFrom(params);
  if (!token) return <MissingToken retryHref={routes.signUp} retryLabel="Recommencer l’inscription" />;
  return <ConfirmEmailForm token={token} redirectTo={safeRedirectPath(params.callbackUrl, routes.account)} />;
}

export default function ConfirmEmailPage({ searchParams }: Props) {
  return (
    <AuthPage
      eyebrow="Dernière étape"
      title="Activer mon compte"
      intro="Pour finir, saisissez le mot de passe que vous venez de choisir."
    >
      <Suspense fallback={<FieldsPlaceholder />}>
        <ConfirmPanel searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
