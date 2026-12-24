import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/account-forms";
import { AuthPage } from "@/components/auth/auth-page";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      eyebrow="Mon compte"
      title="Mot de passe oublié"
      intro="Indiquez l’e-mail de votre compte : nous vous enverrons un lien pour en choisir un nouveau."
      footer={
        <p className="text-sm">
          Vous vous connectez avec Google ? Pas de mot de passe à retrouver :{" "}
          <Link
            href={routes.signIn}
            className="text-mauve-deep underline underline-offset-4"
          >
            continuer avec Google
          </Link>
          .
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthPage>
  );
}
