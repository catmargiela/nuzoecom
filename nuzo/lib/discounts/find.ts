import "server-only";
import { and, count, eq, ne, sql } from "drizzle-orm";
import type { Discount } from "../checkout/totals";
import { discounts } from "../db/catalog-schema";
import type { Database } from "../db/client";
import { orders } from "../db/schema";
import { formatPrice } from "../format";
import { reachesMinimum } from "../checkout/totals";

export type FoundDiscount = { readonly ok: true; readonly discount: Discount } | { readonly ok: false; readonly error: string };

const MAX_CODE_LENGTH = 40;
const refuse = (error: string): FoundDiscount => ({ ok: false, error });

/** Codes are typed by hand: capitals and spaces do not matter. Null when it cannot be one. */
export function normaliseCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.replace(/\s+/g, "").toUpperCase();
  return code.length > 0 && code.length <= MAX_CODE_LENGTH ? code : null;
}

/**
 * The discount behind a code, if this account may use it now on that amount. Uses are
 * counted on paid orders, cancelled ones aside: a customer who already has the payment
 * page open when the last use is taken keeps the price shown there.
 */
export async function findDiscount(db: Database, rawCode: unknown, accountEmail: string, subtotalCents: number): Promise<FoundDiscount> {
  const unknown = refuse("Ce code n’existe pas ou n’est plus valable.");
  const code = normaliseCode(rawCode);
  if (!code) return unknown;
  const [row] = await db
    .select()
    .from(discounts)
    .where(and(eq(discounts.code, code), eq(discounts.enabled, true), sql`${discounts.startsAt} <= now() AND (${discounts.endsAt} IS NULL OR ${discounts.endsAt} > now())`));
  if (!row) return unknown;
  const [uses] = await db
    .select({ all: count(), mine: sql<number>`count(*) FILTER (WHERE ${orders.accountEmail} = ${accountEmail})`.mapWith(Number) })
    .from(orders)
    .where(and(eq(orders.discountId, row.id), ne(orders.status, "cancelled")));
  if (row.usageLimit !== null && (uses?.all ?? 0) >= row.usageLimit) return unknown;
  if (row.oncePerCustomer && (uses?.mine ?? 0) > 0) return refuse("Vous avez déjà utilisé ce code.");
  const { id, kind, value, minSubtotalCents } = row;
  const discount: Discount = { id, code, kind, value, minSubtotalCents };
  if (!reachesMinimum(discount, subtotalCents)) return refuse(`Ce code est valable à partir de ${formatPrice(minSubtotalCents ?? 0)} d’articles.`);
  return { ok: true, discount };
}
