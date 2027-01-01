"use client";

import Link from "next/link";
import { useRef } from "react";
import { useCart } from "@/lib/cart/cart-store";
import { routes } from "@/lib/routes";
import { buttonClasses } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { BagIcon, CloseIcon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { CartLineItem } from "./cart-line-item";
import { CartSummaryPanel } from "./cart-summary-panel";
import { UnavailableNotice } from "./unavailable-notice";
import { useCartDrawer } from "./cart-drawer-context";

export function CartDrawer() {
  const { isOpen, close } = useCartDrawer();
  const cart = useCart();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The removed line's button disappears: move focus to the heading so keyboard users stay in the drawer.
  const focusHeading = (): void => headingRef.current?.focus();

  return (
    <Sheet open={isOpen} onClose={close} side="right" label="Votre panier">
      <div className="flex h-full flex-col bg-ivory">
        <header className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-[1.9rem] leading-none focus:outline-none">
            Votre panier <span className="text-ink-soft">({cart.count})</span>
          </h2>
          <IconButton label="Fermer le panier" onClick={close}>
            <CloseIcon />
          </IconButton>
        </header>
        <UnavailableNotice lines={cart.unavailable} className="mx-6 mt-4" />

        {cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <BagIcon className="text-5xl text-ink-soft" />
            <p className="font-display text-2xl italic">Votre panier est encore vide.</p>
            <Link href={routes.shop} onClick={close} className={buttonClasses("primary")}>
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {cart.items.map((item) => (
                <CartLineItem key={`${item.slug}-${item.colorId}`} item={item} onNavigate={close} onRemoved={focusHeading} />
              ))}
            </ul>
            <CartSummaryPanel cart={cart} onNavigate={close} />
          </>
        )}
      </div>
    </Sheet>
  );
}
