import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleSubmitButton } from "@/components/account/google-submit-button";
import { SignUpForm } from "@/components/auth/account-forms";
import { AuthPage, FieldsPlaceholder, OrDivider } from "@/components/auth/auth-page";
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
      <form action={signInWithGoogle} className="mt-8 w-full">
        <input type="hidden" name="redirectTo" value={routes.account} />
        <GoogleSubmitButton />
      </form>
      <OrDivider />
      <SignUpForm />
    </>
  );
}

export default function SignUpPage() {
  return (
    <AuthPage
      eyebrow="Mon compte"
      title="Créer un compte"
      intro="En un clic avec Google, ou avec votre e-mail : nous vous enverrons un lien pour confirmer l’adresse."
    >
      <Suspense fallback={<FieldsPlaceholder />}>
        <SignUpPanel />
      </Suspense>
      <p className="mt-8 text-ink-soft">
        Déjà un compte ?{" "}
        <Link href={routes.signIn} className="text-mauve-deep underline underline-offset-4">
          Se connecter
        </Link>
      </p>
    </AuthPage>
  );
}
