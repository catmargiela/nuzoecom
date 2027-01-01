"use server";

import { sessionEmail } from "../auth/session-email";
import { priceCartFresh } from "../checkout/live-cart";
import { getDb } from "../db/client";
import { claimRateLimit } from "../rate-limit";
import { findDiscount, type FoundDiscount } from "./find";

/** Enough for typing mistakes, too few to guess codes. */
const MAX_CODES_PER_HOUR = 30;

/** Checks a code for the cart on screen. It is checked again when the payment starts. */
export async function applyDiscountAction(rawCode: unknown, rawLines: unknown): Promise<FoundDiscount> {
  const accountEmail = await sessionEmail();
  if (!accountEmail) return { ok: false, error: "Votre session a expiré. Reconnectez-vous pour utiliser un code." };
  const db = getDb();
  if (!db) return { ok: false, error: "Les codes promo sont momentanément indisponibles." };
  if (!(await claimRateLimit(db, `discount:${accountEmail}`, MAX_CODES_PER_HOUR))) {
    return { ok: false, error: "Trop de codes essayés. Réessayez dans une heure." };
  }
  const priced = await priceCartFresh(db, rawLines);
  if (!priced.ok) return { ok: false, error: "Votre panier a changé. Rechargez la page avant d’utiliser un code." };
  return findDiscount(db, rawCode, accountEmail, priced.cart.subtotalCents);
}
