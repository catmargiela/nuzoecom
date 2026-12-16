import type { Product } from "../catalog/types";

/** What the product form sends, checked into values ready for product_settings. */
export interface ProductSettingValues {
  readonly name: string | null;
  readonly tagline: string | null;
  readonly description: string | null;
  readonly highlights: string[] | null;
  readonly priceCents: number | null;
  readonly compareAtCents: number | null;
  /** undefined: stock not changed in the form, keep what the database has now. */
  readonly stock?: number | null;
  readonly hidden: boolean;
  readonly isNew: boolean | null;
}

export type ParsedProductForm =
  | { readonly ok: true; readonly values: ProductSettingValues }
  | { readonly ok: false; readonly error: string };

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function text(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.replace(CONTROL_CHARS, "").trim().slice(0, max) : "";
}

/** "24,90" or "24.90" → 2490; empty → null; anything else → NaN. */
function euros(raw: string): number | null {
  if (raw === "") return null;
  if (!/^\d{1,5}([.,]\d{1,2})?$/.test(raw)) return Number.NaN;
  return Math.round(Number(raw.replace(",", ".")) * 100);
}

/** A value equal to the code's default is stored as null, so later code edits still apply. */
function unlessDefault<T>(value: T, fallback: T): T | null {
  return JSON.stringify(value) === JSON.stringify(fallback) ? null : value;
}

export function parseProductForm(formData: FormData, product: Product): ParsedProductForm {
  const name = text(formData, "name", 80);
  const tagline = text(formData, "tagline", 200);
  const description = text(formData, "description", 3000);
  const highlights = text(formData, "highlights", 2000)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10);
  const price = euros(text(formData, "price", 10));
  const compareAt = euros(text(formData, "compareAt", 10));
  const stockRaw = text(formData, "stock", 6);

  if (!name) return { ok: false, error: "Le nom est obligatoire." };
  if (price === null || Number.isNaN(price) || price <= 0) return { ok: false, error: "Indiquez un prix valide, par exemple 24,90." };
  if (compareAt !== null && (Number.isNaN(compareAt) || compareAt <= price)) {
    return { ok: false, error: "Le prix barré doit être supérieur au prix de vente (ou laissé vide)." };
  }
  if (stockRaw !== "" && !/^\d{1,5}$/.test(stockRaw)) return { ok: false, error: "Le stock doit être un nombre entier (ou laissé vide)." };

  return {
    ok: true,
    values: {
      name: unlessDefault(name, product.name),
      tagline: unlessDefault(tagline, product.tagline),
      description: unlessDefault(description, product.description),
      highlights: unlessDefault(highlights, [...product.highlights]),
      priceCents: unlessDefault(price, product.priceCents),
      compareAtCents: compareAt,
      ...(stockRaw === text(formData, "stockSeen", 6) ? {} : { stock: stockRaw === "" ? null : Number(stockRaw) }),
      hidden: formData.get("hidden") === "on",
      isNew: unlessDefault(formData.get("isNew") === "on", product.isNew),
    },
  };
}
