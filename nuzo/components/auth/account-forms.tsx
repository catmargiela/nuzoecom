"use client";

import Link from "next/link";
import {
  confirmEmailAction,
  forgotPasswordAction,
  resetPasswordAction,
  signInWithPasswordAction,
  signUpAction,
} from "@/lib/auth/password-actions";
import { PASSWORD_HINT } from "@/lib/auth/password-rules";
import { routes } from "@/lib/routes";
import { AuthField, AuthForm } from "./auth-form";

const LINK_CLASS = "text-mauve-deep underline underline-offset-4";

interface RedirectProps {
  redirectTo: string;
}

export function PasswordSignInForm({ redirectTo }: RedirectProps) {
  return (
    <AuthForm
      action={signInWithPasswordAction}
      submitLabel="Se connecter"
      pendingLabel="Connexion…"
      footer={
        <p className="text-sm">
          <Link href={routes.forgotPassword} className={LINK_CLASS}>
            Mot de passe oublié ?
          </Link>
        </p>
      }
    >
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <AuthField name="email" label="E-mail" type="email" autoComplete="email" />
      <AuthField name="password" label="Mot de passe" autoComplete="current-password" />
    </AuthForm>
  );
}

export function SignUpForm({ redirectTo }: RedirectProps) {
  return (
    <AuthForm action={signUpAction} submitLabel="Créer mon compte" pendingLabel="Création…">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <AuthField name="email" label="E-mail" type="email" autoComplete="email" />
      <AuthField name="password" label="Mot de passe" autoComplete="new-password" hint={PASSWORD_HINT} />
      <AuthField name="confirm" label="Confirmer le mot de passe" autoComplete="new-password" />
    </AuthForm>
  );
}

interface TokenProps {
  token: string;
}

export function ConfirmEmailForm({ token, redirectTo }: TokenProps & RedirectProps) {
  return (
    <AuthForm action={confirmEmailAction} submitLabel="Activer mon compte" pendingLabel="Activation…">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <input type="hidden" name="token" value={token} />
      <AuthField name="password" label="Mot de passe choisi à l’inscription" autoComplete="current-password" />
    </AuthForm>
  );
}

export function ForgotPasswordForm() {
  return (
    <AuthForm action={forgotPasswordAction} submitLabel="Recevoir le lien" pendingLabel="Envoi…">
      <AuthField name="email" label="E-mail du compte" type="email" autoComplete="email" />
    </AuthForm>
  );
}

export function ResetPasswordForm({ token }: TokenProps) {
  return (
    <AuthForm action={resetPasswordAction} submitLabel="Enregistrer" pendingLabel="Enregistrement…">
      <input type="hidden" name="token" value={token} />
      <AuthField name="password" label="Nouveau mot de passe" autoComplete="new-password" hint={PASSWORD_HINT} />
      <AuthField name="confirm" label="Confirmer le mot de passe" autoComplete="new-password" />
    </AuthForm>
  );
}
