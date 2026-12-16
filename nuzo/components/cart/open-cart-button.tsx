"use client";

import { buttonClasses } from "../ui/button";
import { useCartDrawer } from "./cart-drawer-context";

interface OpenCartButtonProps {
  label: string;
  className?: string;
}

export function OpenCartButton({ label, className = "" }: OpenCartButtonProps) {
  const { open } = useCartDrawer();
  return (
    <button type="button" onClick={open} className={buttonClasses("primary", className)}>
      {label}
    </button>
  );
}
