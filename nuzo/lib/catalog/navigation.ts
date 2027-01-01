import "server-only";
import { collectionHref, routes, type NavLink } from "../routes";
import { NEW_ARRIVALS } from "./categories";
import { getCatalog } from "./live";

export interface ShopNavigation {
  readonly shop: readonly NavLink[];
  readonly collections: readonly NavLink[];
  /** Null when the collection is not published. */
  readonly newArrivals: NavLink | null;
}

/** Menu entries, from the collections published in the back office. */
export async function getShopNavigation(): Promise<ShopNavigation> {
  const { collections } = await getCatalog();
  const linksOf = (isCategory: boolean): readonly NavLink[] =>
    collections
      .filter((collection) => collection.isCategory === isCategory)
      .map((collection) => ({ label: collection.name, href: collectionHref(collection) }));
  const arrivals = collections.find((collection) => collection.slug === NEW_ARRIVALS);
  return {
    shop: [{ label: "Tout voir", href: routes.shop }, ...linksOf(true)],
    collections: linksOf(false),
    newArrivals: arrivals ? { label: arrivals.name, href: collectionHref(arrivals) } : null,
  };
}
