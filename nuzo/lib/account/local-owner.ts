import { replaceCart } from "../cart/cart-store";
import { replaceHistory } from "../history/recently-viewed-store";
import { replaceWishlist } from "../wishlist/wishlist-store";

/**
 * Which account the cart, favourites and history kept in this browser belong to
 * (a hash, never the e-mail). Null: what a visitor gathered before signing in.
 */
const OWNER_KEY = "nuzo:owner:v1";
/** Set while this browser holds changes the account has not saved yet. */
const DIRTY_KEY = "nuzo:sync-dirty:v1";
/** Set when a paid order emptied the cart, until the account has saved the empty cart. */
const CART_CLEARED_KEY = "nuzo:cart-cleared:v1";

let paused = false;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the account copy stays the reference, nothing is lost on the server.
  }
}

export const readOwner = (): string | null => read(OWNER_KEY);
export const writeOwner = (accountKey: string): void => write(OWNER_KEY, accountKey);

export const isDirty = (): boolean => read(DIRTY_KEY) !== null;
export const markDirty = (): void => {
  if (!paused) write(DIRTY_KEY, "1");
};
export const clearDirty = (): void => write(DIRTY_KEY, null);

export const cartWasCleared = (): boolean => read(CART_CLEARED_KEY) !== null;
export const markCartCleared = (): void => write(CART_CLEARED_KEY, "1");
export const forgetCartCleared = (): void => write(CART_CLEARED_KEY, null);

/** True once the customer is signing out: nothing more is saved to the account. */
export const isSyncPaused = (): boolean => paused;

/** On sign-out: the account keeps its copy, this browser forgets it (shared computers). */
export function forgetLocalAccount(): void {
  paused = true;
  replaceCart([]);
  replaceWishlist([]);
  replaceHistory([]);
  write(OWNER_KEY, null);
  write(DIRTY_KEY, null);
  write(CART_CLEARED_KEY, null);
}
