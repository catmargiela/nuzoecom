import "server-only";
import { getMailer } from "../email/transport";
import { routes } from "../routes";
import { getShopSettings } from "../settings/live";
import { withReturn } from "./safe-redirect";
import { SITE } from "../site";

function link(path: string, token?: string): string | null {
  const base = process.env.SITE_URL;
  if (!base || !URL.canParse(path, base)) return null;
  const url = new URL(path, base);
  if (token) url.searchParams.set("jeton", token);
  return url.toString();
}

const SIGNATURE = ["", `À bientôt,`, `${SITE.name}`];
const NOT_YOU = "Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail : rien ne changera.";

/**
 * Sends straight away and stores nothing: these links open an account, so they never
 * sit in the e-mail log. False when the mailer or SITE_URL is missing.
 */
async function send(to: string, subject: string, lines: readonly string[]): Promise<boolean> {
  const mailer = getMailer();
  if (!mailer) {
    console.error("[auth-email] Mailer not configured: set RESEND_API_KEY and EMAIL_FROM.");
    return false;
  }
  const { contactEmail } = await getShopSettings();
  await mailer.send({ to, replyTo: contactEmail, subject, body: [...lines, ...SIGNATURE].join("\n") });
  return true;
}

export async function sendConfirmEmail(to: string, token: string, redirectTo: string): Promise<boolean> {
  const url = link(withReturn(routes.confirmEmail, redirectTo), token);
  if (!url) return false;
  return send(to, `Confirmez votre compte ${SITE.name}`, [
    "Bonjour,",
    "",
    "Pour activer votre compte, ouvrez ce lien puis saisissez le mot de passe choisi à l’inscription :",
    url,
    "",
    "Le lien est valable 24 heures.",
    NOT_YOU,
  ]);
}

export async function sendAccountExistsEmail(to: string): Promise<boolean> {
  const signIn = link(routes.signIn);
  const reset = link(routes.forgotPassword);
  if (!signIn || !reset) return false;
  return send(to, `Votre compte ${SITE.name}`, [
    "Bonjour,",
    "",
    "Quelqu’un a demandé à créer un compte avec cette adresse, mais vous en avez déjà un.",
    `Pour vous connecter : ${signIn}`,
    `Mot de passe oublié : ${reset}`,
    "",
    NOT_YOU,
  ]);
}

export async function sendResetPasswordEmail(to: string, token: string): Promise<boolean> {
  const url = link(routes.resetPassword, token);
  if (!url) return false;
  return send(to, `Nouveau mot de passe ${SITE.name}`, [
    "Bonjour,",
    "",
    "Pour choisir un nouveau mot de passe, ouvrez ce lien :",
    url,
    "",
    "Le lien est valable 1 heure.",
    NOT_YOU,
  ]);
}
