"use client";

import { useState } from "react";
import { COLORS } from "@/lib/catalog/colors";
import type { ColorId } from "@/lib/catalog/types";
import { MAX_QUANTITY } from "@/lib/cart/cart-lines";
import { addToCart } from "@/lib/cart/cart-store";
import { formatPrice } from "@/lib/format";
import { useCartDrawer } from "../cart/cart-drawer-context";
import { buttonClasses } from "../ui/button";
import { QuantityStepper } from "../ui/quantity-stepper";
import { useColorSelection } from "./color-selection";
import { WishlistButton } from "./wishlist-button";

interface ProductPurchaseProps {
  slug: string;
  name: string;
  priceCents: number;
  colors: readonly [ColorId, ...ColorId[]];
  /** Out of stock (back office): the button is disabled. */
  soldOut?: boolean;
}

export function ProductPurchase({ slug, name, priceCents, colors, soldOut = false }: ProductPurchaseProps) {
  const { colorId, setColorId } = useColorSelection();
  const [quantity, setQuantity] = useState(1);
  const { open } = useCartDrawer();

  const handleAdd = (): void => {
    addToCart(slug, colorId, quantity);
    setQuantity(1);
    open();
  };

  return (
    <div className="mt-8 space-y-7">
      <fieldset>
        <legend className="text-[0.98rem]">
          Coloris : <span className="text-ink-soft">{COLORS[colorId].name}</span>
        </legend>
        <div className="mt-3 flex gap-3">
          {colors.map((id) => (
            <label key={id} className="cursor-pointer">
              <input
                type="radio"
                name={`color-${slug}`}
                value={id}
                checked={id === colorId}
                onChange={() => setColorId(id)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="block size-9 rounded-full border border-ink/15 ring-offset-[3px] ring-offset-cream transition-shadow peer-checked:ring-1 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-mauve"
                style={{ backgroundColor: COLORS[id].hex }}
              />
              <span className="sr-only">{COLORS[id].name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} max={MAX_QUANTITY} label="Quantité" />
        <button
          type="button"
          onClick={handleAdd}
          disabled={soldOut}
          className={buttonClasses("primary", "flex-1 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50")}
        >
          {soldOut ? "Rupture de stock" : `Ajouter au panier · ${formatPrice(priceCents * quantity)}`}
        </button>
        <WishlistButton slug={slug} name={name} variant="outline" />
      </div>
    </div>
  );
}
