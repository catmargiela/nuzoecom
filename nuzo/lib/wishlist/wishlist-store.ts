import { useSyncExternalStore } from "react";
import { getProduct } from "../catalog/queries";
import { createPersistentStore } from "../store/persistent-store";

const EMPTY_WISHLIST: readonly string[] = [];

/** Keeps only slugs that still exist in the catalog, without duplicates. */
function parseWishlist(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) return EMPTY_WISHLIST;
  const slugs = raw.filter(
    (value: unknown): value is string => typeof value === "string" && !!getProduct(value),
  );
  return [...new Set(slugs)];
}

const wishlistStore = createPersistentStore("nuzo:wishlist:v1", EMPTY_WISHLIST, parseWishlist);

export function toggleWishlist(slug: string): void {
  wishlistStore.update((slugs) =>
    slugs.includes(slug) ? slugs.filter((saved) => saved !== slug) : [...slugs, slug],
  );
}

/** Replaces all favourites (account sync); unknown products are dropped. */
export function replaceWishlist(slugs: unknown): void {
  wishlistStore.update(() => parseWishlist(slugs));
}

/** Current favourites, outside React (e.g. right after a toggle). */
export function readWishlist(): readonly string[] {
  return wishlistStore.getSnapshot();
}

/** Client-only hook: slugs of the saved products, in the order they were added. */
export function useWishlist(): readonly string[] {
  return useSyncExternalStore(
    wishlistStore.subscribe,
    wishlistStore.getSnapshot,
    wishlistStore.getServerSnapshot,
  );
}
