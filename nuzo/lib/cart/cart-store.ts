import { useMemo, useSyncExternalStore } from "react";
import { useProductLookup } from "@/components/catalog/catalog-provider";
import type { ColorId } from "../catalog/types";
import { createPersistentStore } from "../store/persistent-store";
import {
  addLine,
  EMPTY_CART,
  parseCartLines,
  removeLine,
  setLineQuantity,
  summarizeCart,
  type CartLine,
  type CartSummary,
} from "./cart-lines";

const cartStore = createPersistentStore<readonly CartLine[]>(
  "nuzo:cart:v1",
  EMPTY_CART,
  parseCartLines,
);

export function addToCart(slug: string, colorId: ColorId, quantity = 1): void {
  cartStore.update((lines) => addLine(lines, slug, colorId, quantity));
}

export function setCartQuantity(slug: string, colorId: ColorId, quantity: number): void {
  cartStore.update((lines) => setLineQuantity(lines, slug, colorId, quantity));
}

export function removeFromCart(slug: string, colorId: ColorId): void {
  cartStore.update((lines) => removeLine(lines, slug, colorId));
}

/** Replaces the whole cart (account sync). The lines are parsed again, like stored ones. */
export function replaceCart(lines: unknown): void {
  cartStore.update(() => parseCartLines(lines));
}

/** Current cart lines, outside React. */
export function readCartLines(): readonly CartLine[] {
  return cartStore.getSnapshot();
}

/** Client-only hook: the raw cart lines, as stored. */
export function useCartLines(): readonly CartLine[] {
  return useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
}

/** Empties the cart once Stripe has confirmed the order. */
export function clearCart(): void {
  cartStore.update(() => EMPTY_CART);
}

/** Client-only hook: the cart lines resolved against the catalog, with totals. */
export function useCart(): CartSummary {
  const lines = useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getSnapshot,
    cartStore.getServerSnapshot,
  );
  const lookup = useProductLookup();
  return useMemo(() => summarizeCart(lines, lookup), [lines, lookup]);
}
