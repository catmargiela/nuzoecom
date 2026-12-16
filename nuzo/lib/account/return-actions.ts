"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { RETURN_WINDOW_DAYS, returnReasonFrom } from "../orders/returns";
import { routes } from "../routes";

export interface ReturnFormState {
  readonly error: string | null;
  readonly done: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * The customer asks to return a delivered order. One statement checks ownership, the
 * status and the 14-day window, moves the order and records the reason for the shop.
 */
export async function requestReturnAction(_previous: ReturnFormState, formData: FormData): Promise<ReturnFormState> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email) return { error: "Votre session a expiré. Reconnectez-vous.", done: false };
  if (!db) return { error: "Service momentanément indisponible. Réessayez plus tard.", done: false };

  const id = text(formData, "id");
  const reason = returnReasonFrom(text(formData, "reason"));
  const details = text(formData, "details").replace(CONTROL_CHARS, "").trim().slice(0, 500);
  if (!UUID_PATTERN.test(id)) return { error: "Commande introuvable.", done: false };
  if (!reason) return { error: "Choisissez le motif du retour.", done: false };

  const note = details ? `Motif : ${reason}. ${details}` : `Motif : ${reason}.`;
  const result = await db.execute(sql`
    WITH moved AS (
      UPDATE orders SET status = 'return_requested'::order_status, updated_at = now()
      WHERE id = ${id} AND account_email = ${email} AND status = 'delivered'
        -- The window runs from the FIRST delivery: a refused return (back to
        -- "delivered") must not open a new 14-day window.
        AND (
          SELECT min(created_at) FROM order_events
          WHERE order_id = ${id} AND status = 'delivered'
        ) > now() - make_interval(days => ${RETURN_WINDOW_DAYS})
      RETURNING id
    )
    INSERT INTO order_events (order_id, status, note)
    SELECT id, 'return_requested'::order_status, ${note}::text FROM moved
    RETURNING id
  `);
  if (result.rows.length === 0) {
    return {
      error: `Retour impossible ou déjà demandé (délai de ${RETURN_WINDOW_DAYS} jours après la livraison). Rechargez la page.`,
      done: false,
    };
  }
  revalidatePath(routes.order(id));
  return { error: null, done: true };
}
