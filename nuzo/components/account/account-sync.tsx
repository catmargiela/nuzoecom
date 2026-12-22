"use client";

import { useEffect, useRef, useState } from "react";
import {
  cartWasCleared,
  clearDirty,
  forgetCartCleared,
  isDirty,
  isSyncPaused,
  markDirty,
  readOwner,
  writeOwner,
} from "@/lib/account/local-owner";
import { loadAccountStateAction, saveAccountStateAction, type AccountState } from "@/lib/account/state-actions";
import { mergeCartLines } from "@/lib/cart/cart-lines";
import { readCartLines, replaceCart, useCartLines } from "@/lib/cart/cart-store";
import { readHistory, replaceHistory, useRecentlyViewed } from "@/lib/history/recently-viewed-store";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { readWishlist, replaceWishlist, useWishlist } from "@/lib/wishlist/wishlist-store";

const SAVE_DELAY_MS = 600;

interface AccountSyncProps {
  /** Opaque id of the signed-in account (a hash of its e-mail). */
  accountKey: string;
}

const warn = (cause: unknown): void => {
  console.warn("[account-sync] failed", cause instanceof Error ? cause.name : cause);
};

function localState(): AccountState {
  return { cart: readCartLines(), wishlist: readWishlist(), recentlyViewed: readHistory() };
}

/**
 * Combines the account's saved state with this browser's. The saved state wins,
 * unless this browser has something the account has not seen: a visitor's picks
 * before signing in, or changes not saved yet (page closed too soon). Those are
 * added to it. After a paid order, the browser's (emptied) cart wins.
 */
function combine(saved: AccountState, local: AccountState): AccountState {
  const merge = readOwner() === null || isDirty();
  const cart = cartWasCleared() ? local.cart : merge ? mergeCartLines(saved.cart, local.cart) : saved.cart;
  if (!merge) return { ...saved, cart };
  return {
    cart,
    wishlist: [...new Set([...saved.wishlist, ...local.wishlist])],
    recentlyViewed: [...new Set([...local.recentlyViewed, ...saved.recentlyViewed])],
  };
}

function apply(state: AccountState): string {
  replaceCart(state.cart);
  replaceWishlist(state.wishlist);
  replaceHistory(state.recentlyViewed);
  // Stores drop unknown products: what they hold now is what counts.
  return JSON.stringify(localState());
}

/**
 * Keeps the cart, favourites and recently viewed products of a signed-in customer
 * on their account, so they find them on any device and after signing out.
 * Mount with `key={accountKey}`. Renders nothing.
 */
export function AccountSync({ accountKey }: AccountSyncProps) {
  const hydrated = useHydrated();
  const [ready, setReady] = useState(false);
  const cart = useCartLines();
  const wishlist = useWishlist();
  const recentlyViewed = useRecentlyViewed();
  const current = JSON.stringify({ cart, wishlist, recentlyViewed });
  const previous = useRef<string | null>(null);
  /** The state the account is known to hold. */
  const saved = useRef<string | null>(null);

  // Any change made in this browser is unsaved until the account confirms it.
  useEffect(() => {
    if (!hydrated) return;
    if (previous.current !== null && previous.current !== current) markDirty();
    previous.current = current;
  }, [hydrated, current]);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    loadAccountStateAction()
      .then((savedState) => {
        if (cancelled || !savedState || isSyncPaused()) return;
        const applied = apply(combine(savedState, localState()));
        previous.current = applied;
        saved.current = applied === JSON.stringify(savedState) ? applied : null;
        writeOwner(accountKey);
        setReady(true);
      })
      .catch(warn);
    return () => {
      cancelled = true;
    };
  }, [hydrated, accountKey]);

  useEffect(() => {
    if (!ready || current === saved.current) return;
    const timer = window.setTimeout(() => {
      if (isSyncPaused()) return;
      const sent = current;
      saveAccountStateAction(JSON.parse(sent))
        .then(() => {
          saved.current = sent;
          if (previous.current !== sent) return;
          clearDirty();
          forgetCartCleared();
        })
        .catch(warn);
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [ready, current]);

  return null;
}
