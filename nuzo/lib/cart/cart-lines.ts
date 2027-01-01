import { findChoice, type ProductLookup } from "../catalog/availability";
import { isChoiceId, isSlug } from "../catalog/keys";
import type { Choice, Product } from "../catalog/types";

export interface CartLine {
  readonly slug: string;
  /** The picked version (Choice.id), a colour at first: stored carts and orders keep this name. */
  readonly colorId: string;
  readonly quantity: number;
}

export interface CartItem extends CartLine {
  readonly product: Product;
  readonly choice: Choice;
  readonly lineTotalCents: number;
}

export interface CartSummary {
  readonly items: readonly CartItem[];
  readonly count: number;
  readonly subtotalCents: number;
  /** Lines whose product or version is no longer sold: never charged, the customer is told. */
  readonly unavailable: readonly CartLine[];
}

export const MAX_QUANTITY = 10;
/** Most a line may hold, given the stock when it is low. */
export const maxQuantityOf = (choice: Choice): number => Math.min(MAX_QUANTITY, choice.left ?? MAX_QUANTITY);
/** Stripe accepts 100 lines per payment. */
export const MAX_CART_LINES = 100;

export const EMPTY_CART: readonly CartLine[] = [];

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.floor(quantity)));
}

function isSameLine(line: CartLine, slug: string, colorId: string): boolean {
  return line.slug === slug && line.colorId === colorId;
}

export function addLine(
  lines: readonly CartLine[],
  slug: string,
  colorId: string,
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
  colorId: string,
  quantity: number,
): readonly CartLine[] {
  return lines.map((line) =>
    isSameLine(line, slug, colorId) ? { ...line, quantity: clampQuantity(quantity) } : line,
  );
}

export function removeLine(
  lines: readonly CartLine[],
  slug: string,
  colorId: string,
): readonly CartLine[] {
  return lines.filter((line) => !isSameLine(line, slug, colorId));
}

/**
 * Resolves lines against a catalog: the live one in the browser (CatalogProvider) and,
 * at checkout, the one read fresh from the database. What is no longer sold is set aside.
 */
export function summarizeCart(lines: readonly CartLine[], lookup: ProductLookup): CartSummary {
  const items = lines.flatMap((line): CartItem[] => {
    const product = lookup(line.slug);
    const choice = product && findChoice(product, line.colorId);
    if (!product || !choice) return [];
    return [{ ...line, product, choice, lineTotalCents: choice.priceCents * line.quantity }];
  });
  return {
    items,
    unavailable: lines.filter((line) => !items.some((item) => isSameLine(item, line.slug, line.colorId))),
    count: items.reduce((total, item) => total + item.quantity, 0),
    subtotalCents: items.reduce((total, item) => total + item.lineTotalCents, 0),
  };
}

function toCartLine(value: unknown): CartLine | null {
  if (typeof value !== "object" || value === null) return null;
  if (!("slug" in value) || !("colorId" in value) || !("quantity" in value)) return null;
  const { slug, colorId, quantity } = value;
  if (!isSlug(slug) || !isChoiceId(colorId)) return null;
  if (typeof quantity !== "number" || !Number.isInteger(quantity)) return null;
  if (quantity < 1 || quantity > MAX_QUANTITY) return null;
  return { slug, colorId, quantity };
}

/**
 * Validates what comes back from localStorage or from the browser: malformed lines are
 * dropped, and duplicates are merged with their quantity capped. Whether a product still
 * exists is decided by summarizeCart.
 */
export function parseCartLines(raw: unknown): readonly CartLine[] {
  if (!Array.isArray(raw)) return EMPTY_CART;
  return raw.slice(0, MAX_CART_LINES).reduce<readonly CartLine[]>((lines, value: unknown) => {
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
