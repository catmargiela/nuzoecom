"use client";

import { useState } from "react";
import { maxQuantityOf } from "@/lib/cart/cart-lines";
import { addToCart, useCart } from "@/lib/cart/cart-store";
import type { Product } from "@/lib/catalog/types";
import { formatPrice } from "@/lib/format";
import { useCartDrawer } from "../cart/cart-drawer-context";
import { buttonClasses } from "../ui/button";
import { QuantityStepper } from "../ui/quantity-stepper";
import { ChoicePicker } from "./choice-picker";
import { useChoiceSelection } from "./choice-selection";
import { WishlistButton } from "./wishlist-button";

interface ProductPurchaseProps {
  product: Product;
}

export function ProductPurchase({ product }: ProductPurchaseProps) {
  const { choice } = useChoiceSelection();
  const [wanted, setQuantity] = useState(1);
  const { open } = useCartDrawer();
  const inCart = useCart().items.find((item) => item.slug === product.slug && item.colorId === choice.id)?.quantity ?? 0;
  const room = maxQuantityOf(choice) - inCart;
  const max = Math.max(1, room);
  const quantity = Math.min(wanted, max);
  const label = room > 0 ? `Ajouter au panier · ${formatPrice(choice.priceCents * quantity)}` : "Maximum au panier";

  const handleAdd = (): void => {
    addToCart(product.slug, choice.id, quantity);
    setQuantity(1);
    open();
  };

  return (
    <div className="mt-8 space-y-7">
      <ChoicePicker product={product} />
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} max={max} label="Quantité" />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!choice.available || room <= 0}
          className={buttonClasses("primary", "flex-1 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50")}
        >
          {choice.available ? label : "Rupture de stock"}
        </button>
        <WishlistButton slug={product.slug} name={product.name} variant="outline" />
      </div>
    </div>
  );
}
