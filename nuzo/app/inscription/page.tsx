import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleSubmitButton } from "@/components/account/google-submit-button";
import { SignUpForm } from "@/components/auth/account-forms";
import { ReturnLink } from "@/components/auth/return-link";
import {
  AuthPage,
  FieldsPlaceholder,
  OrDivider,
} from "@/components/auth/auth-page";
import { signInWithGoogle } from "@/lib/auth/actions";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { getSession } from "@/lib/auth/session";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Créer un compte",
  robots: { index: false },
};

type Props = PageProps<"/inscription">;

async function SignUpPanel({ searchParams }: Pick<Props, "searchParams">) {
  const redirectTo = safeRedirectPath((await searchParams).callbackUrl, routes.account);
  const session = await getSession();
  if (session?.user) redirect(redirectTo);
  return (
    <>
      <SignUpForm redirectTo={redirectTo} />
      <OrDivider />
      <form action={signInWithGoogle} className="mt-6 w-full">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <GoogleSubmitButton />
      </form>
    </>
  );
}

export default function SignUpPage({ searchParams }: Props) {
  return (
    <AuthPage
      eyebrow="Mon compte"
      title="Créer un compte"
      intro="Avec votre e-mail, nous vous enverrons un lien pour confirmer l’adresse. Ou en un clic avec Google."
      footer={
        <p>
          Déjà un compte ?{" "}
          <ReturnLink href={routes.signIn} searchParams={searchParams}>
            Se connecter
          </ReturnLink>
        </p>
      }
    >
      <Suspense fallback={<FieldsPlaceholder />}>
        <SignUpPanel searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
