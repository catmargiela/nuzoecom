import type { Collection } from "./catalog/types";

export const routes = {
  home: "/",
  shop: "/boutique",
  about: "/a-propos",
  account: "/compte",
  orders: "/compte/commandes",
  order: (id: string) => `/compte/commandes/${id}`,
  addresses: "/compte/adresses",
  favorites: "/compte/favoris",
  recentlyViewed: "/compte/recemment-vus",
  contact: "/compte/contact",
  notifications: "/compte/notifications",
  shippingPolicy: "/livraison",
  returnsPolicy: "/retours",
  privacyPolicy: "/confidentialite",
  terms: "/cgv",
  legalNotice: "/mentions-legales",
  signIn: "/connexion",
  signUp: "/inscription",
  confirmEmail: "/inscription/confirmer",
  forgotPassword: "/mot-de-passe-oublie",
  resetPassword: "/mot-de-passe-oublie/nouveau",
  profile: "/compte/informations",
  checkout: "/commande",
  orderConfirmed: "/commande/confirmee",
  orderCancelled: "/commande/annulee",
  category: (slug: string) => `/boutique/${slug}`,
  collection: (slug: string) => `/collections/${slug}`,
  product: (slug: string) => `/produits/${slug}`,
} as const;

export type NavLink = { readonly label: string; readonly href: string };

/** A collection's page: product families live under /boutique. */
export const collectionHref = ({ slug, isCategory }: Pick<Collection, "slug" | "isCategory">): string =>
  isCategory ? routes.category(slug) : routes.collection(slug);
