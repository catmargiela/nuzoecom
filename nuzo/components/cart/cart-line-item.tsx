"use client";

import Link from "next/link";
import { maxQuantityOf, type CartItem } from "@/lib/cart/cart-lines";
import { removeFromCart, setCartQuantity } from "@/lib/cart/cart-store";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { StockNote } from "../product/price-tag";
import { ProductPhoto } from "../product/product-photo";
import { QuantityStepper } from "../ui/quantity-stepper";

interface CartLineItemProps {
  item: CartItem;
  onNavigate: () => void;
  /** Called after the line is removed, so focus can move somewhere that still exists. */
  onRemoved: () => void;
}

export function CartLineItem({ item, onNavigate, onRemoved }: CartLineItemProps) {
  const { product, choice, colorId, quantity } = item;
  const href = routes.product(product.slug);

  return (
    <li className="flex gap-4 py-5">
      <Link
        href={href}
        onClick={onNavigate}
        tabIndex={-1}
        aria-hidden="true"
        className="relative size-24 shrink-0 overflow-hidden rounded-[3px] bg-blush"
      >
        <ProductPhoto src={choice.images[0]} alt="" sizes="96px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} onClick={onNavigate} className="font-display text-xl leading-tight hover:underline">
              {product.name}
            </Link>
            {choice.name ? <p className="text-sm text-ink-soft">{product.choiceLabel} : {choice.name}</p> : null}
            {choice.available && quantity <= maxQuantityOf(choice) ? null : <StockNote available={choice.available} left={choice.left} />}
          </div>
          <p className="shrink-0 tabular-nums">{formatPrice(item.lineTotalCents)}</p>
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <QuantityStepper
            size="sm"
            value={quantity}
            max={maxQuantityOf(choice)}
            label={`Quantité de ${product.name}`}
            onChange={(next) => setCartQuantity(product.slug, colorId, next)}
          />
          <button
            type="button"
            onClick={() => {
              removeFromCart(product.slug, colorId);
              onRemoved();
            }}
            className="text-sm text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
          >
            Retirer<span className="sr-only"> {product.name} du panier</span>
          </button>
        </div>
      </div>
    </li>
  );
}
