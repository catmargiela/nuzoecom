"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { orders, supportRequests } from "../db/schema";
import { routes } from "../routes";
import { countRecentRequests, SUPPORT_SUBJECTS } from "./support";

export interface ContactFormState {
  readonly error: string | null;
  readonly sent: boolean;
}

const MAX_PER_DAY = 5;
const MESSAGE_LENGTH = { min: 10, max: 2000 } as const;
/** Control characters other than line breaks and tabs. */
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

const fail = (error: string): ContactFormState => ({ error, sent: false });

/** Saves a message for the shop. The account comes from the session, never from the form. */
export async function sendContactAction(_previous: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email) return fail("Votre session a expiré. Reconnectez-vous.");
  if (!db) return fail("Service momentanément indisponible. Réessayez dans quelques instants.");

  const subject = SUPPORT_SUBJECTS.find((value) => value === formData.get("subject"));
  const rawMessage = formData.get("message");
  const message = typeof rawMessage === "string" ? rawMessage.trim() : "";
  if (!subject) return fail("Choisissez un sujet.");
  if (message.length < MESSAGE_LENGTH.min) return fail("Votre message est un peu court : précisez votre demande.");
  if (message.length > MESSAGE_LENGTH.max) return fail(`Votre message dépasse ${MESSAGE_LENGTH.max} caractères.`);
  if (CONTROL_CHARACTERS.test(message)) return fail("Votre message contient des caractères non autorisés.");

  // The order number is kept only if that order belongs to the account.
  const rawNumber = Number(formData.get("orderNumber"));
  let orderNumber: number | null = null;
  if (Number.isInteger(rawNumber) && rawNumber > 0) {
    const [owned] = await db
      .select({ number: orders.number })
      .from(orders)
      .where(and(eq(orders.number, rawNumber), eq(orders.accountEmail, email)));
    if (!owned) return fail("Ce numéro de commande ne correspond à aucune de vos commandes.");
    orderNumber = owned.number;
  }

  if ((await countRecentRequests(db, email)) >= MAX_PER_DAY) {
    return fail("Vous avez déjà envoyé plusieurs messages aujourd’hui. Nous vous répondons au plus vite.");
  }
  await db.insert(supportRequests).values({ accountEmail: email, subject, message, orderNumber });
  revalidatePath(routes.contact);
  return { error: null, sent: true };
}
