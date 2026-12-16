import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/catalog/types";

interface PriceTagProps {
  product: Pick<Product, "priceCents" | "compareAtCents">;
  className?: string;
}

/** Price, with the former price struck through during a promotion. */
export function PriceTag({ product, className = "" }: PriceTagProps) {
  const { priceCents, compareAtCents } = product;
  if (compareAtCents === undefined) return <span className={`tabular-nums ${className}`}>{formatPrice(priceCents)}</span>;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span className="text-mauve-deep">{formatPrice(priceCents)}</span>
      <s className="text-[0.8em] text-ink-soft">
        <span className="sr-only">au lieu de </span>
        {formatPrice(compareAtCents)}
      </s>
    </span>
  );
}

interface StockNoteProps {
  stock: number | undefined;
}

/** "Rupture de stock" or "Plus que N" when few are left; nothing when stock is untracked. */
export function StockNote({ stock }: StockNoteProps) {
  if (stock === undefined || stock > 5) return null;
  return (
    <span className="text-[0.95rem] text-mauve-deep">{stock === 0 ? "Rupture de stock" : `Plus que ${stock} en stock`}</span>
  );
}
