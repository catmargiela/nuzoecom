/** Brand-wide settings shared by the layout, the cart and the content pages. */
export const SITE = {
  name: "NUZO",
  baseline: "Rangement & Beauté",
  tagline: "Chaque chose à sa belle place.",
  description:
    "Des rangements beauté élégants et fonctionnels pour un espace beauté harmonieux. Chaque chose à sa belle place.",
  email: "nuzo.contact@gmail.com",
  /** Flat shipping fee, charged on every order. Placeholder amount, to confirm. */
  standardShippingCents: 490,
  /** Delivery window shown on Stripe's payment page, in business days. */
  deliveryDays: { min: 7, max: 15 },
  announcements: [
    "Livraison suivie en 7 à 15 jours ouvrés",
    "Retours sous 14 jours après réception",
    "Paiement 100 % sécurisé",
  ],
} as const;
