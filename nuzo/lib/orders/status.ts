import type { OrderStatus } from "../db/schema";

/** Customer-facing wording of each status. */
export const STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  paid: "Payée",
  processing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  return_requested: "Retour demandé",
  returned: "Retour reçu",
  refunded: "Remboursée",
  cancelled: "Annulée",
};

/** Message of the notification sent when an order reaches a status. */
export const STATUS_NOTIFICATIONS: Readonly<Record<OrderStatus, string>> = {
  paid: "Votre paiement est confirmé, merci pour votre commande.",
  processing: "Votre commande est en cours de préparation.",
  shipped: "Votre commande a été expédiée.",
  delivered: "Votre commande a été livrée.",
  return_requested: "Votre demande de retour est enregistrée.",
  returned: "Nous avons bien reçu votre retour.",
  refunded: "Votre remboursement a été effectué.",
  cancelled: "Votre commande a été annulée.",
};

/** Steps of a normal delivery, in order; returns, refunds and cancellations are outside of it. */
export const DELIVERY_PATH = ["paid", "processing", "shipped", "delivered"] as const satisfies readonly OrderStatus[];
export type DeliveryStatus = (typeof DELIVERY_PATH)[number];

export function isOnDeliveryPath(status: OrderStatus): status is DeliveryStatus {
  return DELIVERY_PATH.some((step) => step === status);
}

/** Filters of "Mes commandes", as they appear in the URL (?statut=…). */
export const ORDER_FILTERS = [
  { slug: "toutes", label: "Toutes les commandes", statuses: null },
  { slug: "en-cours", label: "En traitement", statuses: ["paid", "processing"] },
  { slug: "expediees", label: "Expédiées", statuses: ["shipped"] },
  { slug: "livrees", label: "Livrées", statuses: ["delivered"] },
  { slug: "retours", label: "Retours et remboursements", statuses: ["return_requested", "returned", "refunded"] },
] as const satisfies readonly { slug: string; label: string; statuses: readonly OrderStatus[] | null }[];

export type OrderFilter = (typeof ORDER_FILTERS)[number];
export type OrderFilterSlug = OrderFilter["slug"];

/** Unknown or missing values fall back to "toutes". */
export function orderFilterFrom(value: unknown): OrderFilter {
  return ORDER_FILTERS.find((filter) => filter.slug === value) ?? ORDER_FILTERS[0];
}
