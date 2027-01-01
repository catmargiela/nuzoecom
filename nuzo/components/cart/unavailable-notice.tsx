"use client";

import type { CartLine } from "@/lib/cart/cart-lines";
import { removeFromCart } from "@/lib/cart/cart-store";

interface UnavailableNoticeProps {
  lines: readonly CartLine[];
  className?: string;
}

/**
 * Tells that articles of the cart are not on sale, instead of letting them vanish from the order.
 * "En ce moment": the catalog on screen may be a minute old, or the one kept for an outage.
 */
export function UnavailableNotice({ lines, className = "" }: UnavailableNoticeProps) {
  if (lines.length === 0) return null;
  const many = lines.length > 1;
  return (
    <div role="status" className={`rounded-[3px] bg-blush px-4 py-3 ${className}`}>
      <p>
        {many
          ? `${lines.length} articles de votre panier ne sont pas disponibles en ce moment : ils ne font pas partie de votre commande.`
          : "Un article de votre panier n’est pas disponible en ce moment : il ne fait pas partie de votre commande."}
      </p>
      <button
        type="button"
        onClick={() => lines.forEach((line) => removeFromCart(line.slug, line.colorId))}
        className="mt-1 text-sm text-mauve-deep underline underline-offset-4"
      >
        {many ? "Les retirer du panier" : "Le retirer du panier"}
      </button>
    </div>
  );
}
