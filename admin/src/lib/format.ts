import type { MessageStatus, OrderStatus, ProductStatus } from "./types";

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const dateTime = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fullDay = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const dayOnly = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export const formatCents = (cents: number): string => euros.format(cents / 100);
export const formatDate = (iso: string): string => dateTime.format(new Date(iso));
/** For a "2026-12-31" that already is the right day. */
export const formatDay = (day: string): string => dayOnly.format(new Date(`${day}T00:00:00Z`));
export const formatFullDay = (day: string): string => fullDay.format(new Date(`${day}T00:00:00Z`));

/** The page of a customer, known by e-mail; in the query, so that it stays out of the logs. */
export const customerPath = (email: string): string => `/customers/detail?${new URLSearchParams({ email })}`;

export const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count > 1 ? many : one}`;

/** 1250 → "12,50", for an input. */
export const centsToInput = (cents: number | null): string => (cents === null ? "" : (cents / 100).toFixed(2).replace(".", ","));

/** "12,5" or "1 200.50" → cents; null when it is not an amount. */
export function parseCents(text: string): number | null {
  const clean = text.replace(/[\s€]/g, "").replace(",", ".");
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** A whole number, or null. */
export function parseCount(text: string): number | null {
  return /^-?\d{1,7}$/.test(text.trim()) ? Number(text) : null;
}

export type Tone = "neutral" | "info" | "success" | "warning" | "critical" | "attention";

/** Colours say what to do: yellow waits for the shop, blue is on its way, green is done. */
export const ORDER_STATUS: Readonly<Record<OrderStatus, { readonly label: string; readonly tone: Tone }>> = {
  paid: { label: "À préparer", tone: "attention" },
  processing: { label: "En préparation", tone: "attention" },
  shipped: { label: "Expédiée", tone: "info" },
  delivered: { label: "Livrée", tone: "success" },
  return_requested: { label: "Retour demandé", tone: "warning" },
  returned: { label: "Retour reçu", tone: "warning" },
  refunded: { label: "Remboursée", tone: "neutral" },
  cancelled: { label: "Annulée", tone: "critical" },
};

/** A slip goes with a parcel to send, or to print again: never with an order that came back or was called off. */
export const hasSlip = (status: OrderStatus): boolean => status === "paid" || status === "processing" || status === "shipped";

export const MESSAGE_STATUS: Readonly<Record<MessageStatus, { readonly label: string; readonly tone: Tone }>> = {
  open: { label: "À répondre", tone: "attention" },
  answered: { label: "Répondu", tone: "success" },
  closed: { label: "Clos", tone: "neutral" },
};

export const PRODUCT_STATUS: Readonly<Record<ProductStatus, { readonly label: string; readonly tone: Tone }>> = {
  active: { label: "Actif", tone: "success" },
  draft: { label: "Brouillon", tone: "info" },
  archived: { label: "Archivé", tone: "neutral" },
};
