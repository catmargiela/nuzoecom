"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { getDb } from "../db/client";
import { deliverPendingEmails } from "../email/outbox";
import { queueStatusEmail } from "../email/order-emails";
import { getProduct } from "../catalog/queries";
import { CATALOG_TAG } from "../catalog/settings";
import { ORDER_STATUSES, orders, productSettings, supportRequests, type OrderStatus } from "../db/schema";
import { applyStatusChange, changesStock } from "../orders/status-change";
import { canMove } from "../orders/transitions";
import { parseProductForm } from "./product-form";
import { adminFromSession } from "./session";

export interface AdminFormState {
  readonly error: string | null;
  readonly done: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (error: string): AdminFormState => ({ error, done: false });

function field(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function statusFrom(value: string): OrderStatus | null {
  return ORDER_STATUSES.find((status) => status === value) ?? null;
}

/**
 * Moves an order to its next status and records the event the customer sees as a
 * notification, in one statement. The update only applies if the order is still in
 * the status the form was shown with, so two tabs cannot overwrite each other.
 */
export async function updateOrderStatusAction(_previous: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const db = getDb();
  if (!(await adminFromSession())) return fail("Accès refusé.");
  if (!db) return fail("Base de données indisponible.");

  const id = field(formData, "id", 36);
  const from = statusFrom(field(formData, "from", 30));
  const to = statusFrom(field(formData, "status", 30));
  const note = field(formData, "note", 500) || null;
  const carrier = field(formData, "carrier", 60) || null;
  const tracking = field(formData, "tracking", 100) || null;
  if (!UUID_PATTERN.test(id) || !from || !to) return fail("Formulaire invalide.");
  if (!canMove(from, to)) return fail("Ce changement de statut n’est pas possible.");
  if (to === "shipped" && !tracking) return fail("Indiquez le numéro de suivi pour une commande expédiée.");

  const moved = await applyStatusChange(db, { id, from, to, note, carrier, tracking });
  if (!moved) return fail("La commande a changé entre-temps : rechargez la page.");
  if (changesStock(to)) updateTag(CATALOG_TAG);
  // The status has changed either way: a missing e-mail is reported, not turned into a failure.
  const emailed = await queueStatusEmail(db, id, to, { carrier, tracking }).catch((cause: unknown) => {
    console.error("[admin] Status e-mail not queued:", cause instanceof Error ? cause.name : "unknown error");
    return false;
  });
  if (emailed) after(() => deliverPendingEmails(db));
  revalidatePath("/admin", "layout");
  return { error: null, done: true };
}

/** Answers a customer's message; they see it in their space and get a notification. */
export async function replySupportAction(_previous: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const db = getDb();
  if (!(await adminFromSession())) return fail("Accès refusé.");
  if (!db) return fail("Base de données indisponible.");
  const id = field(formData, "id", 36);
  const reply = field(formData, "reply", 4000);
  if (!UUID_PATTERN.test(id)) return fail("Formulaire invalide.");
  if (reply.length < 2) return fail("Écrivez une réponse.");
  const updated = await db
    .update(supportRequests)
    .set({ reply, repliedAt: new Date(), status: "answered" })
    // Only open requests without an answer: a sent reply is never silently replaced.
    .where(and(eq(supportRequests.id, id), isNull(supportRequests.reply), ne(supportRequests.status, "closed")))
    .returning({ id: supportRequests.id });
  if (updated.length === 0) return fail("Cette demande a déjà une réponse ou est close : rechargez la page.");
  revalidatePath("/admin/demandes");
  return { error: null, done: true };
}

export async function closeSupportAction(formData: FormData): Promise<void> {
  const db = getDb();
  if (!(await adminFromSession()) || !db) return;
  const id = field(formData, "id", 36);
  if (!UUID_PATTERN.test(id)) return;
  await db
    .update(supportRequests)
    .set({ status: "closed" })
    .where(and(eq(supportRequests.id, id), ne(supportRequests.status, "closed")));
  revalidatePath("/admin/demandes");
}

/** Saves the shop's private note on an order (never shown to the customer). */
export async function saveAdminNoteAction(_previous: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const db = getDb();
  if (!(await adminFromSession())) return fail("Accès refusé.");
  if (!db) return fail("Base de données indisponible.");
  const id = field(formData, "id", 36);
  const note = field(formData, "note", 2000) || null;
  if (!UUID_PATTERN.test(id)) return fail("Formulaire invalide.");
  const updated = await db.update(orders).set({ adminNote: note }).where(eq(orders.id, id)).returning({ id: orders.id });
  if (updated.length === 0) return fail("Cette commande n’existe plus.");
  revalidatePath(`/admin/commandes/${id}`);
  return { error: null, done: true };
}

/** Saves the back-office changes of one catalog product; the shop shows them at once. */
export async function saveProductAction(_previous: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const db = getDb();
  if (!(await adminFromSession())) return fail("Accès refusé.");
  if (!db) return fail("Base de données indisponible.");
  const product = getProduct(field(formData, "slug", 80));
  if (!product) return fail("Produit introuvable.");
  const parsed = parseProductForm(formData, product);
  if (!parsed.ok) return fail(parsed.error);
  await db
    .insert(productSettings)
    .values({ slug: product.slug, ...parsed.values })
    .onConflictDoUpdate({ target: productSettings.slug, set: { ...parsed.values } });
  updateTag(CATALOG_TAG);
  return { error: null, done: true };
}

/** Drops every back-office change of a product: the defaults from the code apply again. */
export async function resetProductAction(formData: FormData): Promise<void> {
  const db = getDb();
  if (!(await adminFromSession()) || !db) return;
  const product = getProduct(field(formData, "slug", 80));
  if (!product) return;
  await db.delete(productSettings).where(eq(productSettings.slug, product.slug));
  updateTag(CATALOG_TAG);
}
