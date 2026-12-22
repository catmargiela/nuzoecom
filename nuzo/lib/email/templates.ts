import { SHIPPING_COUNTRIES } from "../checkout/address";
import type { EmailKind, OrderStatus } from "../db/schema";
import { formatPrice } from "../format";
import { STATUS_NOTIFICATIONS } from "../orders/status";
import { routes } from "../routes";
import { SITE } from "../site";

/** What the e-mails need from an order; matches the `orders` row. */
export interface EmailOrder {
  readonly id: string;
  readonly number: number;
  readonly accountEmail: string | null;
  readonly email: string;
  readonly customerName: string;
  readonly phone: string | null;
  readonly shippingLine1: string;
  readonly shippingLine2: string | null;
  readonly shippingPostalCode: string;
  readonly shippingCity: string;
  readonly shippingCountry: string;
  readonly subtotalCents: number;
  readonly shippingCents: number;
  readonly totalCents: number;
}

export interface EmailItem {
  readonly name: string;
  readonly unitCents: number;
  readonly quantity: number;
}

/** A rendered e-mail, ready to be stored in the outbox. */
export interface EmailDraft {
  readonly kind: EmailKind;
  readonly orderId: string;
  readonly toAddress: string;
  readonly subject: string;
  readonly body: string;
}

export interface TrackingInfo {
  readonly carrier: string | null;
  readonly tracking: string | null;
}

/** Statuses the customer is told about by e-mail ("paid" has its own confirmation). */
export const EMAILED_STATUSES: ReadonlySet<OrderStatus> = new Set(["shipped", "delivered", "returned", "refunded", "cancelled"]);

function siteLink(path: string): string | null {
  const base = process.env.SITE_URL;
  return base && URL.canParse(path, base) ? new URL(path, base).toString() : null;
}

function countryName(code: string): string {
  return SHIPPING_COUNTRIES.find((country) => country.code === code)?.name ?? code;
}

function itemLines(items: readonly EmailItem[]): string[] {
  return items.map((item) => `- ${item.name} × ${item.quantity} : ${formatPrice(item.unitCents * item.quantity)}`);
}

function totals(order: EmailOrder): string[] {
  const shipping = order.shippingCents === 0 ? "offerte" : formatPrice(order.shippingCents);
  return [`Sous-total : ${formatPrice(order.subtotalCents)}`, `Livraison : ${shipping}`, `Total payé : ${formatPrice(order.totalCents)}`];
}

function address(order: EmailOrder): string[] {
  return [
    order.customerName,
    order.shippingLine1,
    ...(order.shippingLine2 ? [order.shippingLine2] : []),
    `${order.shippingPostalCode} ${order.shippingCity}`,
    countryName(order.shippingCountry),
  ];
}

/** Customer link to the order, only for orders tied to an account (guests cannot open it). */
function customerOrderLink(order: EmailOrder): string[] {
  const link = order.accountEmail ? siteLink(routes.order(order.id)) : null;
  return link ? ["", `Suivre votre commande : ${link}`] : [];
}

const signature = ["", "À très vite,", `L’équipe ${SITE.name}`, SITE.email];

/** Alert to the shop: everything needed to prepare the parcel. */
export function adminNewOrderEmail(order: EmailOrder, items: readonly EmailItem[]): EmailDraft {
  const link = siteLink(routes.adminOrder(order.id));
  const body = [
    `Nouvelle commande n° ${order.number} : ${formatPrice(order.totalCents)}.`,
    "",
    ...itemLines(items),
    "",
    ...totals(order),
    "",
    "Livraison :",
    ...address(order),
    "",
    `E-mail : ${order.email}`,
    ...(order.phone ? [`Téléphone : ${order.phone}`] : []),
    ...(link ? ["", `Voir la commande : ${link}`] : []),
  ].join("\n");
  return { kind: "admin_new_order", orderId: order.id, toAddress: SITE.email, subject: `Nouvelle commande n° ${order.number} · ${formatPrice(order.totalCents)}`, body };
}

export function orderConfirmationEmail(order: EmailOrder, items: readonly EmailItem[]): EmailDraft {
  const body = [
    `Bonjour ${order.customerName},`,
    "",
    `Merci pour votre commande n° ${order.number} : votre paiement est confirmé.`,
    `Nous préparons votre colis ; il vous parviendra sous ${SITE.deliveryDays.min} à ${SITE.deliveryDays.max} jours ouvrés.`,
    "",
    ...itemLines(items),
    "",
    ...totals(order),
    "",
    "Adresse de livraison :",
    ...address(order),
    ...customerOrderLink(order),
    ...signature,
  ].join("\n");
  return { kind: "order_confirmation", orderId: order.id, toAddress: order.email, subject: `${SITE.name} · Commande n° ${order.number} confirmée`, body };
}

export function orderStatusEmail(order: EmailOrder, status: OrderStatus, tracking: TrackingInfo): EmailDraft {
  const trackingLines =
    status === "shipped" && tracking.tracking
      ? ["", `Numéro de suivi : ${tracking.tracking}${tracking.carrier ? ` (${tracking.carrier})` : ""}`]
      : [];
  const body = [
    `Bonjour ${order.customerName},`,
    "",
    `Commande n° ${order.number} : ${STATUS_NOTIFICATIONS[status]}`,
    ...trackingLines,
    ...customerOrderLink(order),
    ...signature,
  ].join("\n");
  return { kind: "order_status", orderId: order.id, toAddress: order.email, subject: `${SITE.name} · Commande n° ${order.number}`, body };
}
