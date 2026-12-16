import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { GoogleSubmitButton } from "@/components/account/google-submit-button";
import { ArchMark } from "@/components/brand/logo";
import { signInWithGoogle } from "@/lib/auth/actions";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

type Props = PageProps<"/connexion">;

/** Auth.js sends `?error=<code>` back here when the Google flow fails. */
const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  Configuration: "La connexion avec Google n’est pas encore disponible. Réessayez un peu plus tard.",
  AccessDenied: "La connexion a été refusée.",
};
const DEFAULT_ERROR = "La connexion n’a pas abouti. Réessayez.";

function errorMessage(code: unknown): string | null {
  if (typeof code !== "string") return null;
  return Object.hasOwn(ERROR_MESSAGES, code) ? ERROR_MESSAGES[code] : DEFAULT_ERROR;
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
        <p role="alert" className="mt-8 w-full rounded-[3px] bg-blush px-4 py-3 text-mauve-deep">
          {error}
        </p>
      ) : null}
      <form action={signInWithGoogle} className="mt-8 w-full">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <GoogleSubmitButton />
      </form>
    </>
  );
}

export default function SignInPage({ searchParams }: Props) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center lg:py-24">
      <ArchMark className="h-20 w-auto text-ink" />
      <p className="eyebrow mt-8">Mon compte</p>
      <h1 className="mt-4 font-display text-5xl italic">Bienvenue chez NUZO</h1>
      <p className="mt-4 text-lg text-ink-soft">
        Connectez-vous pour retrouver vos favoris. Première visite ? Votre compte
        se crée en un clic.
      </p>
      <Suspense fallback={<div aria-hidden="true" className="mt-8 h-[3.4rem] w-full animate-pulse rounded-[3px] bg-shell" />}>
        <SignInPanel searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-sm text-ink-soft">
        Nous ne recevons de Google que votre nom, votre e-mail et votre photo de profil.
      </p>
    </div>
  );
}
