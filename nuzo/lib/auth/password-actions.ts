"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { registerCustomer } from "../account/register-customer";
import { getDb } from "../db/client";
import { claimRateLimit } from "../rate-limit";
import { routes } from "../routes";
import { sendAccountExistsEmail, sendConfirmEmail, sendResetPasswordEmail } from "./auth-emails";
import { clientIp, findCredential, parseEmail, storePassword } from "./credentials";
import { passwordProblem, spendPasswordCheck, verifyPassword } from "./password";
import { safeRedirectPath, withReturn } from "./safe-redirect";
import { STAFF_PROVIDER, staffHandoffUrl } from "./staff-handoff";
import { createStaffTicket } from "./staff-ticket";
import { consumeAuthToken, createAuthToken, peekAuthToken } from "./tokens";

export interface AuthFormState {
  readonly error: string | null;
  /** Shown instead of the form once the request went through. */
  readonly done: string | null;
}

const fail = (error: string): AuthFormState => ({ error, done: null });
const done = (message: string): AuthFormState => ({ error: null, done: message });

const MESSAGES = {
  unavailable: "Service momentanément indisponible. Réessayez dans quelques instants.",
  email: "Saisissez une adresse e-mail valide.",
  mismatch: "Les deux mots de passe ne sont pas identiques.",
  tooMany: "Trop de tentatives. Réessayez dans une heure.",
  signIn: "E-mail ou mot de passe incorrect. Si vous venez de créer votre compte, ouvrez d’abord le lien de confirmation reçu par e-mail.",
  link: "Ce lien n’est plus valable. Demandez-en un nouveau.",
  sent: "C’est noté. Si cette adresse peut être utilisée, un e-mail vient de vous être envoyé : ouvrez le lien qu’il contient (pensez aux indésirables).",
} as const;

/** E-mails one visitor and one address may trigger per hour. */
const MAX_REQUESTS_PER_IP = 20;
const MAX_EMAILS_PER_ADDRESS = 5;

const text = (formData: FormData, name: string): string => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

async function allowEmail(email: string): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const ip = await clientIp();
  return (await claimRateLimit(db, `auth-ip:${ip}`, MAX_REQUESTS_PER_IP)) && (await claimRateLimit(db, `auth-mail:${email}`, MAX_EMAILS_PER_ADDRESS));
}

function newPasswordProblem(formData: FormData): string | null {
  const password = text(formData, "password");
  return passwordProblem(password) ?? (password === text(formData, "confirm") ? null : MESSAGES.mismatch);
}

/**
 * Sign-up: stores the password unconfirmed and sends the confirmation link. The answer
 * is the same whether the address is new or known, so it says nothing about accounts.
 */
export async function signUpAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = parseEmail(formData.get("email"));
  if (!email) return fail(MESSAGES.email);
  const problem = newPasswordProblem(formData);
  if (problem) return fail(problem);
  const db = getDb();
  if (!db) return fail(MESSAGES.unavailable);
  if (!(await allowEmail(email))) return fail(MESSAGES.tooMany);

  // An unconfirmed password can be replaced: only the owner of the inbox can activate it,
  // and activation asks for the password again (see confirmEmailAction). A confirmed one
  // is never replaced here. Both paths hash once, and e-mails go out after the answer,
  // so the response time says nothing about the account either.
  const existing = await findCredential(db, email);
  const password = text(formData, "password");
  let stored = false;
  if (existing?.emailVerifiedAt) await spendPasswordCheck(password);
  else stored = await storePassword(db, email, password, false);
  const token = stored ? await createAuthToken(db, email, "verify_email") : null;
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), routes.account);
  after(() => (token ? sendConfirmEmail(email, token, redirectTo) : sendAccountExistsEmail(email)).catch(logSendFailure));
  return done(MESSAGES.sent);
}

function logSendFailure(cause: unknown): void {
  console.error("[auth-email] Send failed:", cause instanceof Error ? cause.name : "unknown error");
}

/**
 * Opens the account from the e-mail link. The password is asked again, so a link
 * clicked by someone who did not sign up cannot switch on a stranger's password.
 */
export async function confirmEmailAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const db = getDb();
  if (!db) return fail(MESSAGES.unavailable);
  const token = formData.get("token");
  const email = await peekAuthToken(db, token, "verify_email");
  if (!email) return fail(MESSAGES.link);
  if (!(await claimRateLimit(db, `confirm:${email}`, 10))) return fail(MESSAGES.tooMany);
  const credential = await findCredential(db, email);
  const password = text(formData, "password");
  if (!credential || !(await verifyPassword(password, credential.passwordHash))) {
    return fail("Ce n’est pas le mot de passe choisi à l’inscription.");
  }
  if (!(await consumeAuthToken(db, token, "verify_email"))) return fail(MESSAGES.link);
  await storePassword(db, email, password, true);
  await registerCustomer(email);
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), routes.account);
  return signInOrFail(email, password, withReturn(`${routes.profile}?bienvenue=1`, redirectTo));
}

/** Signs in through Auth.js; on success it redirects (by throwing), so this only returns errors. */
async function signInOrFail(email: string, password: string, redirectTo: string): Promise<AuthFormState> {
  try {
    await signIn("credentials", { email, password, redirectTo });
  } catch (error: unknown) {
    if (error instanceof AuthError) return fail(MESSAGES.signIn);
    throw error;
  }
  return fail(MESSAGES.signIn);
}

/** Staff are signed in to the shop too, or coming back from the back office they would be strangers here. */
async function openStaffSession(email: string): Promise<void> {
  const ticket = createStaffTicket(email);
  if (!ticket) return;
  await signIn(STAFF_PROVIDER, { email, ticket, redirect: false }).catch((cause: unknown) => {
    // The back office stays reachable whatever happens here.
    console.error("[auth] Staff not signed in to the shop:", cause instanceof Error ? cause.name : "unknown error");
  });
}

export async function signInWithPasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = parseEmail(formData.get("email"));
  if (!email) return fail(MESSAGES.email);
  const password = text(formData, "password");
  // Asked for every sign-in, so that the answer time does not tell staff addresses apart.
  const backOffice = await staffHandoffUrl(email, password);
  if (backOffice) {
    await openStaffSession(email);
    redirect(backOffice);
  }
  return signInOrFail(email, password, safeRedirectPath(formData.get("redirectTo"), routes.account));
}

/** Sends a reset link to known accounts; the answer is the same for unknown ones. */
export async function forgotPasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = parseEmail(formData.get("email"));
  if (!email) return fail(MESSAGES.email);
  const db = getDb();
  if (!db) return fail(MESSAGES.unavailable);
  if (!(await allowEmail(email))) return fail(MESSAGES.tooMany);
  if (await findCredential(db, email)) {
    const token = await createAuthToken(db, email, "reset_password");
    // After the answer: a send only for known accounts must not show in the response time.
    after(() => sendResetPasswordEmail(email, token).catch(logSendFailure));
  }
  return done(MESSAGES.sent);
}

/** New password from the e-mail link; the link proves the address, so it also confirms it. */
export async function resetPasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const problem = newPasswordProblem(formData);
  if (problem) return fail(problem);
  const db = getDb();
  if (!db) return fail(MESSAGES.unavailable);
  const email = await consumeAuthToken(db, formData.get("token"), "reset_password");
  if (!email) return fail(MESSAGES.link);
  const password = text(formData, "password");
  await storePassword(db, email, password, true);
  return signInOrFail(email, password, routes.account);
}
