import { formatPrice } from "@/lib/format";

interface PriceTagProps {
  priceCents: number;
  compareAtCents: number | null;
  /** Other versions cost more: the price shown is the lowest. */
  from?: boolean;
  className?: string;
}

/** Price, with the former price struck through during a promotion. */
export function PriceTag({ priceCents, compareAtCents, from = false, className = "" }: PriceTagProps) {
  const price = `${from ? "Dès " : ""}${formatPrice(priceCents)}`;
  if (compareAtCents === null) return <span className={`tabular-nums ${className}`}>{price}</span>;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span className="text-mauve-deep">{price}</span>
      <s className="text-[0.8em] text-ink-soft">
        <span className="sr-only">au lieu de </span>
        {formatPrice(compareAtCents)}
      </s>
    </span>
  );
}

interface StockNoteProps {
  available: boolean;
  /** Units left when they are few, null otherwise. */
  left?: number | null;
}

/** "Rupture de stock" or "Plus que N" when few are left; nothing the rest of the time. */
export function StockNote({ available, left = null }: StockNoteProps) {
  if (available && left === null) return null;
  return <span className="text-[0.95rem] text-mauve-deep">{available ? `Plus que ${left} en stock` : "Rupture de stock"}</span>;
}
