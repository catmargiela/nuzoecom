"use client";

import { useCart } from "@/lib/cart/cart-store";
import { IconButton } from "../ui/icon-button";
import { BagIcon } from "../ui/icons";
import { useCartDrawer } from "./cart-drawer-context";

export function CartButton() {
  const { open } = useCartDrawer();
  const { count } = useCart();

  return (
    <IconButton label={`Ouvrir le panier, ${count} article${count > 1 ? "s" : ""}`} onClick={open}>
      <BagIcon />
      <span
        aria-hidden="true"
        className="absolute top-1 right-0.5 flex size-[18px] items-center justify-center rounded-full bg-mauve font-sans text-[0.62rem] leading-none text-ivory tabular-nums"
      >
        {count}
      </span>
    </IconButton>
  );
}
