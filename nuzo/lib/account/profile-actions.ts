"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { routes } from "../routes";
import { parseProfile, saveProfile, type ProfileErrors } from "./profile";

export interface ProfileFormState {
  readonly error: string | null;
  readonly fieldErrors: ProfileErrors;
  readonly saved: boolean;
}

/** Saves "Mes informations" for the signed-in customer (public endpoint: the account comes from the session). */
export async function saveProfileAction(_previous: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email) return { error: "Votre session a expiré. Reconnectez-vous.", fieldErrors: {}, saved: false };
  if (!db) return { error: "Service momentanément indisponible. Réessayez dans quelques instants.", fieldErrors: {}, saved: false };
  const parsed = parseProfile(formData);
  if (!parsed.ok) return { error: "Vérifiez les champs signalés.", fieldErrors: parsed.errors, saved: false };
  await saveProfile(db, email, parsed.profile);
  revalidatePath(routes.profile);
  // Right after sign-up, carry on to the account; later edits stay on the page.
  if (formData.get("welcome") === "1") redirect(routes.account);
  return { error: null, fieldErrors: {}, saved: true };
}
