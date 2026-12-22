"use client";

import { useEffect } from "react";
import { markCartCleared } from "@/lib/account/local-owner";
import { clearCart } from "@/lib/cart/cart-store";

/**
 * Rendered only on a confirmed order: empties the cart stored in the browser, and
 * flags it so the account's saved cart (still holding the paid items) is replaced.
 */
export function ClearCart() {
  useEffect(() => {
    clearCart();
    markCartCleared();
  }, []);
  return null;
}
