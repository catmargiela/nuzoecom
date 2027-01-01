/** What the back office can change without a deployment. */
export interface ShopSettings {
  /** Mailbox the shop reads: shown to customers, and receives the new orders. */
  readonly contactEmail: string;
  readonly shippingCents: number;
  /** Shipping is free from this amount of products, discount deducted; null: never. */
  readonly freeShippingFromCents: number | null;
  /** In business days. */
  readonly deliveryDays: { readonly min: number; readonly max: number };
  /** Messages of the bar at the top of the site, in turn; none hides it. */
  readonly announcements: readonly string[];
}

/** Without a database: local setups, builds, and the shop's first minutes after an outage. */
export const DEFAULT_SETTINGS: ShopSettings = {
  contactEmail: "nuzo.contact@gmail.com",
  shippingCents: 490,
  freeShippingFromCents: null,
  deliveryDays: { min: 7, max: 15 },
  announcements: ["Livraison suivie en 7 à 15 jours ouvrés", "Retours sous 14 jours après réception", "Paiement 100 % sécurisé"],
};
