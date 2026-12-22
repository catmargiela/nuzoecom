"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../db/client";
import { resendEmail, type SendOutcome } from "../email/outbox";
import { routes } from "../routes";
import { adminFromSession } from "./session";

export interface ResendState {
  readonly message: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES: Readonly<Record<SendOutcome, string>> = {
  sent: "E-mail envoyé.",
  failed: "L’envoi a encore échoué : vérifiez le mot de passe d’application Gmail.",
  not_configured: "L’envoi n’est pas configuré (GMAIL_USER et GMAIL_APP_PASSWORD).",
  not_found: "Cet e-mail est déjà parti ou en cours d’envoi : rechargez la page.",
};

/** Back-office "Renvoyer": sends one e-mail now and says how it went. */
export async function resendEmailAction(_previous: ResendState, formData: FormData): Promise<ResendState> {
  const db = getDb();
  if (!(await adminFromSession())) return { message: "Accès refusé." };
  if (!db) return { message: "Base de données indisponible." };
  const id = formData.get("id");
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) return { message: "Formulaire invalide." };
  const outcome = await resendEmail(db, id);
  revalidatePath(routes.adminEmails);
  return { message: MESSAGES[outcome] };
}
