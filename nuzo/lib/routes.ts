import { CATEGORIES, COLLECTIONS } from "./catalog/categories";
import type { CategorySlug, CollectionSlug } from "./catalog/types";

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
  loyalty: "/compte/fidelite",
  admin: "/admin",
  adminOrders: "/admin/commandes",
  adminOrdersExport: "/admin/commandes/export",
  adminOrder: (id: string) => `/admin/commandes/${id}`,
  adminReturns: "/admin/retours",
  adminFailedCheckouts: "/admin/paiements",
  adminSupport: "/admin/demandes",
  adminProducts: "/admin/produits",
  adminReviews: "/admin/avis",
  adminNotifications: "/admin/notifications",
  adminEmails: "/admin/emails",
  adminProduct: (slug: string) => `/admin/produits/${slug}`,
  adminCustomers: "/admin/clients",
  adminCustomer: (email: string) => `/admin/clients/${encodeURIComponent(email)}`,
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
  category: (slug: CategorySlug) => `/boutique/${slug}`,
  collection: (slug: CollectionSlug) => `/collections/${slug}`,
  product: (slug: string) => `/produits/${slug}`,
} as const;

export type NavLink = { readonly label: string; readonly href: string };

export const SHOP_LINKS: readonly NavLink[] = [
  { label: "Tout voir", href: routes.shop },
  ...CATEGORIES.map((category) => ({
    label: category.name,
    href: routes.category(category.slug),
  })),
];

export const COLLECTION_LINKS: readonly NavLink[] = COLLECTIONS.map((collection) => ({
  label: collection.name,
  href: routes.collection(collection.slug),
}));
