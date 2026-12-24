import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleSubmitButton } from "@/components/account/google-submit-button";
import { PasswordSignInForm } from "@/components/auth/account-forms";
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
  title: "Connexion",
  robots: { index: false },
};

type Props = PageProps<"/connexion">;

/** Auth.js sends `?error=<code>` back here when the Google flow fails. */
const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  Configuration:
    "La connexion avec Google n’est pas encore disponible. Réessayez un peu plus tard.",
  AccessDenied: "La connexion a été refusée.",
};
const DEFAULT_ERROR = "La connexion n’a pas abouti. Réessayez.";

function errorMessage(code: unknown): string | null {
  if (typeof code !== "string") return null;
  return Object.hasOwn(ERROR_MESSAGES, code)
    ? ERROR_MESSAGES[code]
    : DEFAULT_ERROR;
}

async function SignInPanel({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const redirectTo = safeRedirectPath(params.callbackUrl, routes.account);
  const session = await getSession();
  if (session?.user) redirect(redirectTo);
  const error = errorMessage(params.error);

  return (
    <>
      {error ? (
        <p
          role="alert"
          className="mt-6 w-full rounded-[3px] bg-blush px-4 py-3 text-mauve-deep"
        >
          {error}
        </p>
      ) : null}
      <PasswordSignInForm redirectTo={redirectTo} />
      <OrDivider />
      <form action={signInWithGoogle} className="mt-6 w-full">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <GoogleSubmitButton />
      </form>
    </>
  );
}

export default function SignInPage({ searchParams }: Props) {
  return (
    <AuthPage
      eyebrow="Mon compte"
      title="Connexion"
      intro="Connectez-vous pour retrouver votre panier, vos favoris et vos commandes."
      footer={
        <>
          <p>
            Pas encore de compte ?{" "}
            <Link
              href={routes.signUp}
              className="text-mauve-deep underline underline-offset-4"
            >
              Créer un compte
            </Link>
          </p>
          <p className="text-sm">
            Avec Google, nous ne recevons que votre nom, votre e-mail et votre
            photo de profil.
          </p>
        </>
      }
    >
      <Suspense fallback={<FieldsPlaceholder />}>
        <SignInPanel searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
