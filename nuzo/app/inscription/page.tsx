import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleSubmitButton } from "@/components/account/google-submit-button";
import { SignUpForm } from "@/components/auth/account-forms";
import {
  AuthPage,
  FieldsPlaceholder,
  OrDivider,
} from "@/components/auth/auth-page";
import { signInWithGoogle } from "@/lib/auth/actions";
import { getSession } from "@/lib/auth/session";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Créer un compte",
  robots: { index: false },
};

async function SignUpPanel() {
  const session = await getSession();
  if (session?.user) redirect(routes.account);
  return (
    <>
      <SignUpForm />
      <OrDivider />
      <form action={signInWithGoogle} className="mt-6 w-full">
        <input type="hidden" name="redirectTo" value={routes.account} />
        <GoogleSubmitButton />
      </form>
    </>
  );
}

export default function SignUpPage() {
  return (
    <AuthPage
      eyebrow="Mon compte"
      title="Créer un compte"
      intro="Avec votre e-mail, nous vous enverrons un lien pour confirmer l’adresse. Ou en un clic avec Google."
      footer={
        <p>
          Déjà un compte ?{" "}
          <Link
            href={routes.signIn}
            className="text-mauve-deep underline underline-offset-4"
          >
            Se connecter
          </Link>
        </p>
      }
    >
      <Suspense fallback={<FieldsPlaceholder />}>
        <SignUpPanel />
      </Suspense>
    </AuthPage>
  );
}
