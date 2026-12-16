"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { CartDrawer } from "./cart-drawer";
import { CartDrawerContext } from "./cart-drawer-context";

export function CartDrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ isOpen, open, close }), [isOpen, open, close]);

  return (
    <CartDrawerContext value={value}>
      {children}
      <CartDrawer />
    </CartDrawerContext>
  );
}
