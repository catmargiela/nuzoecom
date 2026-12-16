"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sessionEmail } from "../auth/session-email";
import { parseShippingAddress, type AddressErrors } from "../checkout/address";
import { getDb } from "../db/client";
import { addresses } from "../db/schema";
import { routes } from "../routes";
import { countAddresses, MAX_ADDRESSES, ownedAddress } from "./addresses";

export interface AddressFormState {
  readonly error: string | null;
  readonly fieldErrors: AddressErrors;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (error: string, fieldErrors: AddressErrors = {}): AddressFormState => ({ error, fieldErrors });

/** Server actions are public endpoints: the account always comes from the session. */
const accountEmail = sessionEmail;

function idFrom(formData: FormData): string | null {
  const value = formData.get("id");
  return typeof value === "string" && UUID_PATTERN.test(value) ? value : null;
}

/** Creates or updates an address of the signed-in customer, then goes back to the list. */
export async function saveAddressAction(_previous: AddressFormState, formData: FormData): Promise<AddressFormState> {
  const email = await accountEmail();
  const db = getDb();
  if (!email) return fail("Votre session a expiré. Reconnectez-vous.");
  if (!db) return fail("Service momentanément indisponible. Réessayez dans quelques instants.");

  // Same rules as the checkout; the account e-mail fills the field this form does not have.
  const parsed = parseShippingAddress({ ...Object.fromEntries(formData), email });
  if (!parsed.ok) return fail("Vérifiez les champs signalés.", parsed.errors);
  const { firstName, lastName, phone, line1, line2, postalCode, city, country } = parsed.address;
  const values = { firstName, lastName, phone, line1, line2: line2 || null, postalCode, city, country };
  const id = idFrom(formData);
  const makeDefault = formData.get("makeDefault") === "on";

  if (id) {
    const updated = await db.update(addresses).set(values).where(ownedAddress(email, id)).returning({ id: addresses.id });
    if (updated.length === 0) return fail("Cette adresse n’existe plus.");
    if (makeDefault) await markDefault(email, id);
  } else {
    const existing = await countAddresses(db, email);
    if (existing >= MAX_ADDRESSES) return fail(`Vous pouvez enregistrer ${MAX_ADDRESSES} adresses au maximum.`);
    const [created] = await db
      .insert(addresses)
      .values({ ...values, accountEmail: email, isDefault: existing === 0 })
      .returning({ id: addresses.id });
    if (makeDefault && created && existing > 0) await markDefault(email, created.id);
  }
  revalidatePath(routes.addresses);
  redirect(routes.addresses);
}

/**
 * Makes one of the account's addresses the default and clears the others, in a single
 * statement. An id that is not the account's changes nothing.
 */
async function markDefault(email: string, id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  const [owned] = await db.select({ id: addresses.id }).from(addresses).where(ownedAddress(email, id));
  if (!owned) return;
  await db
    .update(addresses)
    .set({ isDefault: sql`${addresses.id} = ${owned.id}` })
    .where(eq(addresses.accountEmail, email));
}

export async function setDefaultAddressAction(formData: FormData): Promise<void> {
  const email = await accountEmail();
  const id = idFrom(formData);
  if (!email || !id) return;
  await markDefault(email, id);
  revalidatePath(routes.addresses);
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  const email = await accountEmail();
  const id = idFrom(formData);
  const db = getDb();
  if (!email || !id || !db) return;
  await db.delete(addresses).where(ownedAddress(email, id));
  revalidatePath(routes.addresses);
}
