import { isColorId } from "../catalog/colors";
import { getProduct } from "../catalog/queries";
import type { ProductLookup } from "../catalog/availability";
import type { ColorId, Product } from "../catalog/types";

export interface CartLine {
  readonly slug: string;
  readonly colorId: ColorId;
  readonly quantity: number;
}

export interface CartItem extends CartLine {
  readonly product: Product;
  readonly lineTotalCents: number;
}

export interface CartSummary {
  readonly items: readonly CartItem[];
  readonly count: number;
  readonly subtotalCents: number;
}

export const MAX_QUANTITY = 10;

export const EMPTY_CART: readonly CartLine[] = [];

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.floor(quantity)));
}

function isSameLine(line: CartLine, slug: string, colorId: ColorId): boolean {
  return line.slug === slug && line.colorId === colorId;
}

export function addLine(
  lines: readonly CartLine[],
  slug: string,
  colorId: ColorId,
  quantity: number,
): readonly CartLine[] {
  const existing = lines.find((line) => isSameLine(line, slug, colorId));
  if (!existing) return [...lines, { slug, colorId, quantity: clampQuantity(quantity) }];
  return lines.map((line) =>
    isSameLine(line, slug, colorId)
      ? { ...line, quantity: clampQuantity(line.quantity + quantity) }
      : line,
  );
}

export function setLineQuantity(
  lines: readonly CartLine[],
  slug: string,
  colorId: ColorId,
  quantity: number,
): readonly CartLine[] {
  return lines.map((line) =>
    isSameLine(line, slug, colorId) ? { ...line, quantity: clampQuantity(quantity) } : line,
  );
}

export function removeLine(
  lines: readonly CartLine[],
  slug: string,
  colorId: ColorId,
): readonly CartLine[] {
  return lines.filter((line) => !isSameLine(line, slug, colorId));
}

/**
 * Resolves lines against a catalog: the live one in the browser (CatalogProvider) and,
 * at checkout, settings read fresh from the database. Unknown or hidden products drop out.
 */
export function summarizeCart(lines: readonly CartLine[], lookup: ProductLookup): CartSummary {
  const items = lines.flatMap((line): CartItem[] => {
    const product = lookup(line.slug);
    if (!product) return [];
    return [{ ...line, product, lineTotalCents: product.priceCents * line.quantity }];
  });
  return {
    items,
    count: items.reduce((total, item) => total + item.quantity, 0),
    subtotalCents: items.reduce((total, item) => total + item.lineTotalCents, 0),
  };
}

function toCartLine(value: unknown): CartLine | null {
  if (typeof value !== "object" || value === null) return null;
  if (!("slug" in value) || !("colorId" in value) || !("quantity" in value)) return null;
  const { slug, colorId, quantity } = value;
  if (typeof slug !== "string" || !isColorId(colorId)) return null;
  if (typeof quantity !== "number" || !Number.isInteger(quantity)) return null;
  if (quantity < 1 || quantity > MAX_QUANTITY) return null;
  const product = getProduct(slug);
  if (!product || !product.colors.includes(colorId)) return null;
  return { slug, colorId, quantity };
}

/**
 * Validates what comes back from localStorage: unknown or tampered lines are
 * dropped, and duplicates are merged with their quantity capped.
 */
export function parseCartLines(raw: unknown): readonly CartLine[] {
  if (!Array.isArray(raw)) return EMPTY_CART;
  return raw.reduce<readonly CartLine[]>((lines, value: unknown) => {
    const line = toCartLine(value);
    return line ? addLine(lines, line.slug, line.colorId, line.quantity) : lines;
  }, EMPTY_CART);
}

/** Both carts in one: each line once, with the larger of the two quantities. */
export function mergeCartLines(first: readonly CartLine[], second: readonly CartLine[]): readonly CartLine[] {
  return second.reduce<readonly CartLine[]>((lines, line) => {
    const existing = lines.find((current) => isSameLine(current, line.slug, line.colorId));
    if (!existing) return [...lines, line];
    return setLineQuantity(lines, line.slug, line.colorId, Math.max(existing.quantity, line.quantity));
  }, first);
}
