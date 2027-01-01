import "server-only";
import type { CartSummary } from "../cart/cart-lines";
import type { Database } from "../db/client";
import { findDiscount } from "../discounts/find";
import { readSettings } from "../settings/read";
import { DEFAULT_SETTINGS, type ShopSettings } from "../settings/types";
import { priceCartFresh } from "./live-cart";
import { changesTotal, totalsOf, type Discount, type Totals } from "./totals";

export interface Quote {
  readonly cart: CartSummary;
  readonly settings: ShopSettings;
  readonly discount: Discount | null;
  readonly totals: Totals;
}

/** What the customer had on screen when they asked to pay. */
export interface ShownQuote {
  readonly code: string | null;
  readonly totalCents: number;
}

export type Quoted =
  | { readonly ok: true; readonly quote: Quote }
  | {
      readonly ok: false;
      /** "changed": what the customer sees is out of date; "discount": the code no longer applies. */
      readonly reason: "changed" | "discount" | "unavailable";
      readonly error: string;
      /** The code as it stands now, when it was read and still applies. */
      readonly discount?: Discount;
    };

const UNAVAILABLE = "Le paiement en ligne est momentanément indisponible. Réessayez dans quelques instants.";
/** Below this Stripe refuses a payment in euros. */
const MIN_TOTAL_CENTS = 50;

const refuse = (reason: "changed" | "discount" | "unavailable", error: string): Quoted => ({ ok: false, reason, error });

function parseShown(raw: unknown): ShownQuote | null {
  if (typeof raw !== "object" || raw === null || !("code" in raw) || !("totalCents" in raw)) return null;
  const { code, totalCents } = raw;
  if ((code !== null && typeof code !== "string") || typeof totalCents !== "number") return null;
  return { code, totalCents };
}

async function settingsNow(db: Database | null): Promise<ShopSettings | null> {
  if (!db) return DEFAULT_SETTINGS;
  return readSettings(db).catch((cause: unknown) => {
    console.error("[checkout] Settings unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return null;
  });
}

/**
 * Everything the payment will charge, read fresh from the database. Refused when it is not
 * the total the customer saw: a price, an article or a fee has changed since.
 */
export async function quoteCheckout(db: Database | null, accountEmail: string, rawLines: unknown, rawShown: unknown): Promise<Quoted> {
  const shown = parseShown(rawShown);
  if (!shown) return refuse("changed", "Votre commande a changé. Vérifiez-la avant de payer.");
  const [priced, settings] = await Promise.all([priceCartFresh(db, rawLines), settingsNow(db)]);
  if (!settings || (!priced.ok && priced.reason === "unavailable")) return refuse("unavailable", UNAVAILABLE);
  if (!priced.ok) {
    return priced.reason === "stock"
      ? refuse("changed", `${priced.name ?? "Un article"} n’est plus disponible en quantité suffisante. Ajustez votre panier.`)
      : refuse("changed", "Votre panier ne contient aucun article disponible.");
  }
  const { cart } = priced;
  const found = shown.code && db ? await findDiscount(db, shown.code, accountEmail, cart.subtotalCents) : null;
  if (found && !found.ok) return refuse("discount", `${found.error} Il a été retiré : vérifiez le nouveau total avant de payer.`);
  const current = found?.discount;
  // A code that saves nothing, like free shipping when it is already free, is not used up.
  const discount = current && changesTotal(cart.subtotalCents, settings, current) ? current : null;
  const totals = totalsOf(cart.subtotalCents, settings, discount);
  if (totals.totalCents !== shown.totalCents) {
    const error = "Votre commande a changé depuis l’ouverture de la page. Vérifiez le nouveau total, puis validez à nouveau.";
    return { ok: false, reason: "changed", error, discount: current };
  }
  if (totals.totalCents < MIN_TOTAL_CENTS) return refuse("discount", "Ce code ne peut pas couvrir toute la commande. Il a été retiré.");
  return { ok: true, quote: { cart, settings, discount, totals } };
}
