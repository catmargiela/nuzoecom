"use client";

import { isAvailable } from "@/lib/catalog/availability";
import { isColorId } from "@/lib/catalog/colors";
import { addToCart } from "@/lib/cart/cart-store";
import type { CartLine } from "@/lib/cart/cart-lines";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useCartDrawer } from "../cart/cart-drawer-context";
import { useProductLookup } from "../catalog/catalog-provider";
import { buttonClasses } from "../ui/button";

export interface ReorderItem {
  readonly productSlug: string;
  readonly colorId: string;
  readonly quantity: number;
}

interface ReorderButtonProps {
  items: readonly ReorderItem[];
  orderNumber: number;
  className?: string;
}

/** Puts the products of a past order back in the cart, at today's prices. Hidden when none is still on sale. */
export function ReorderButton({ items, orderNumber, className = "" }: ReorderButtonProps) {
  const lookup = useProductLookup();
  const { open } = useCartDrawer();
  const hydrated = useHydrated();

  const lines = items.flatMap(({ productSlug, colorId, quantity }): CartLine[] => {
    const product = lookup(productSlug);
    if (!product || !isAvailable(product) || !isColorId(colorId) || !product.colors.includes(colorId)) return [];
    return [{ slug: productSlug, colorId, quantity }];
  });
  if (lines.length === 0) return null;

  const reorder = (): void => {
    lines.forEach((line) => addToCart(line.slug, line.colorId, line.quantity));
    open();
  };

  return (
    <button type="button" onClick={reorder} disabled={!hydrated} className={buttonClasses("outline", className)}>
      Racheter
      <span className="sr-only"> les articles de la commande n° {orderNumber}</span>
    </button>
  );
}
