"use client";

import { useEffect } from "react";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { syncWishlistAction } from "@/lib/wishlist/sync-action";
import { useWishlist } from "@/lib/wishlist/wishlist-store";

const DEBOUNCE_MS = 800;

/**
 * Sends the favourites saved in this browser to the customer's account, so the shop
 * can see them. Mounted in the account area (the favourite button syncs on each click);
 * the server ignores visitors who are not signed in. Renders nothing.
 */
export function WishlistSync() {
  const slugs = useWishlist();
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      syncWishlistAction(slugs).catch((cause: unknown) => {
        console.warn("[wishlist] sync failed", cause instanceof Error ? cause.name : cause);
      });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [slugs, hydrated]);

  return null;
}
