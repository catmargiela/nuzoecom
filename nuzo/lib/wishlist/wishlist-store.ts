import { useSyncExternalStore } from "react";
import { parseSlugs } from "../catalog/keys";
import { createPersistentStore } from "../store/persistent-store";

const EMPTY_WISHLIST: readonly string[] = [];

const MAX_FAVOURITES = 100;

/** Products that have left the shop stay saved: they are only hidden, and may come back. */
const parseWishlist = (raw: unknown): readonly string[] => parseSlugs(raw, MAX_FAVOURITES);

const wishlistStore = createPersistentStore("nuzo:wishlist:v1", EMPTY_WISHLIST, parseWishlist);

export function toggleWishlist(slug: string): void {
  wishlistStore.update((slugs) =>
    slugs.includes(slug) ? slugs.filter((saved) => saved !== slug) : [...slugs, slug],
  );
}

/** Replaces all favourites (account sync). */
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
