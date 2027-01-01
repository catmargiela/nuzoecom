import type { StaffUser } from "./types";

/** The same list as backend/internal/staff/permissions.go, which is where access is enforced. */
export const PERMISSIONS = [
  { id: "orders", label: "Commandes", help: "préparer, expédier, annuler, e-mails" },
  { id: "refunds", label: "Remboursements", help: "rendre l’argent aux clients" },
  { id: "products", label: "Produits", help: "catalogue, collections, stock, avis" },
  { id: "customers", label: "Clients", help: "coordonnées, achats, messages" },
  { id: "discounts", label: "Réductions", help: "codes promo" },
  { id: "analytics", label: "Statistiques", help: "chiffre d’affaires et ventes" },
  { id: "settings", label: "Réglages", help: "livraison, contact, annonces" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["id"];

/** "owner": for owners only. */
export type Area = Permission | "owner";

export const can = (user: Pick<StaffUser, "owner" | "permissions">, area: Area): boolean => user.owner || (area !== "owner" && user.permissions.includes(area));

export const accessSummary = (user: Pick<StaffUser, "owner" | "permissions">): string =>
  user.owner ? "Propriétaire : accès à tout, équipe comprise" : PERMISSIONS.filter(({ id }) => user.permissions.includes(id)).map(({ label }) => label).join(", ");

/** Refunding goes through the order: without one, no other. */
export function togglePermission(permissions: readonly Permission[], id: Permission, on: boolean): readonly Permission[] {
  if (on) return [...new Set<Permission>([...permissions, ...(id === "refunds" ? ["orders" as const] : []), id])];
  return permissions.filter((other) => other !== id && !(id === "orders" && other === "refunds"));
}
