import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { ShippingAddress } from "../checkout/address";
import type { Database } from "../db/client";
import { addresses } from "../db/schema";
import { countAddresses, MAX_ADDRESSES } from "./addresses";

/**
 * Keeps the address typed at checkout in the customer's account and makes it the
 * default, so the next order starts with it. An identical saved address is reused.
 */
export async function rememberCheckoutAddress(db: Database, accountEmail: string, address: ShippingAddress): Promise<void> {
  const values = {
    firstName: address.firstName,
    lastName: address.lastName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 || null,
    postalCode: address.postalCode,
    city: address.city,
    country: address.country,
  };
  const same = and(
    eq(addresses.accountEmail, accountEmail),
    eq(addresses.firstName, values.firstName),
    eq(addresses.lastName, values.lastName),
    eq(addresses.phone, values.phone),
    eq(addresses.line1, values.line1),
    values.line2 === null ? isNull(addresses.line2) : eq(addresses.line2, values.line2),
    eq(addresses.postalCode, values.postalCode),
    eq(addresses.city, values.city),
    eq(addresses.country, values.country),
  );
  const [existing] = await db.select({ id: addresses.id }).from(addresses).where(same).limit(1);
  let id = existing?.id;
  if (!id) {
    if ((await countAddresses(db, accountEmail)) >= MAX_ADDRESSES) return;
    const [created] = await db.insert(addresses).values({ ...values, accountEmail }).returning({ id: addresses.id });
    id = created?.id;
  }
  if (!id) return;
  await db
    .update(addresses)
    .set({ isDefault: sql`${addresses.id} = ${id}` })
    .where(eq(addresses.accountEmail, accountEmail));
}
