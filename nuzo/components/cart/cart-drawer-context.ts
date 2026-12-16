"use client";

import { createContext, use } from "react";

export interface CartDrawerState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const CartDrawerContext = createContext<CartDrawerState | null>(null);

export function useCartDrawer(): CartDrawerState {
  const state = use(CartDrawerContext);
  if (!state) throw new Error("useCartDrawer must be used inside <CartDrawerProvider>");
  return state;
}
