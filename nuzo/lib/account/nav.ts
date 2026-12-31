import { routes, type NavLink } from "../routes";

export interface AccountTab extends NavLink {
  /** Pages opened from this tab, which keep it marked. */
  readonly also?: readonly string[];
}

/** Tabs of the account area, in display order. */
export const ACCOUNT_TABS: readonly AccountTab[] = [
  { label: "Accueil", href: routes.account, also: [routes.notifications] },
  { label: "Commandes", href: routes.orders },
  { label: "Profil", href: routes.profile },
  { label: "Adresses", href: routes.addresses },
  { label: "Fidélité", href: routes.loyalty },
  { label: "Favoris", href: routes.favorites, also: [routes.recentlyViewed] },
  { label: "Aide", href: routes.contact },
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
