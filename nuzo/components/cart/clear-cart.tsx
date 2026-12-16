"use client";

import { useEffect } from "react";
import { clearCart } from "@/lib/cart/cart-store";

/** Rendered only on a confirmed order: empties the cart stored in the browser. */
export function ClearCart() {
  useEffect(() => {
    clearCart();
  }, []);
  return null;
}
