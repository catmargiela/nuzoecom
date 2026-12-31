import { routes, type NavLink } from "../routes";

export interface AccountTab extends NavLink {
  /** Pages opened from this tab, which keep it marked. */
  readonly also?: readonly string[];
}

/** Tabs of the account area, in display order. */
export const ACCOUNT_TABS: readonly AccountTab[] = [
  { label: "Accueil", href: routes.account },
  { label: "Commandes", href: routes.orders, also: [routes.notifications] },
  { label: "Profil", href: routes.profile },
  { label: "Adresses", href: routes.addresses },
  { label: "Favoris", href: routes.favorites, also: [routes.recentlyViewed] },
  { label: "Aide", href: routes.contact },
];

/** Short menu of the header's account icon. */
export const ACCOUNT_MENU: readonly NavLink[] = [
  { label: "Mes informations", href: routes.profile },
  { label: "Mes commandes", href: routes.orders },
  { label: "Mes adresses", href: routes.addresses },
];
