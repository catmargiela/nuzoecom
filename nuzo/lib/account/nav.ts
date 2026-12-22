import { routes, type NavLink } from "../routes";
import { ORDER_FILTERS } from "../orders/status";

export interface AccountNavSection {
  readonly title: string;
  readonly links: readonly NavLink[];
}

const orderLink = (slug: string, label: string): NavLink => ({
  label,
  href: slug === "toutes" ? routes.orders : `${routes.orders}?statut=${slug}`,
});

/** Sections of the account sidebar, in display order. */
export const ACCOUNT_NAV: readonly AccountNavSection[] = [
  {
    title: "Mon compte",
    links: [
      { label: "Tableau de bord", href: routes.account },
      { label: "Mes informations", href: routes.profile },
      { label: "Mes adresses", href: routes.addresses },
      { label: "Ma fidélité", href: routes.loyalty },
    ],
  },
  { title: "Mes commandes", links: ORDER_FILTERS.map((filter) => orderLink(filter.slug, filter.label)) },
  {
    title: "Mon historique",
    links: [
      { label: "Mes favoris", href: routes.favorites },
      { label: "Récemment vus", href: routes.recentlyViewed },
    ],
  },
  {
    title: "Service client",
    links: [
      { label: "Nous contacter", href: routes.contact },
      { label: "Mes notifications", href: routes.notifications },
    ],
  },
  {
    title: "Politiques",
    links: [
      { label: "Livraison", href: routes.shippingPolicy },
      { label: "Retours et remboursements", href: routes.returnsPolicy },
      { label: "Confidentialité et cookies", href: routes.privacyPolicy },
      { label: "Conditions générales de vente", href: routes.terms },
      { label: "Mentions légales", href: routes.legalNotice },
    ],
  },
];

/** Short menu of the header's account icon. */
export const ACCOUNT_MENU: readonly NavLink[] = [
  { label: "Mes informations", href: routes.profile },
  { label: "Mes commandes", href: routes.orders },
  { label: "Mes adresses", href: routes.addresses },
  { label: "Ma fidélité", href: routes.loyalty },
  { label: "Mes favoris", href: routes.favorites },
  { label: "Récemment vus", href: routes.recentlyViewed },
  { label: "Mes notifications", href: routes.notifications },
  { label: "Nous contacter", href: routes.contact },
];
