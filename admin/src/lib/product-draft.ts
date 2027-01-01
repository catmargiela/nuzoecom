import type { Product, ProductMedia, ProductOption, ProductStatus, Variant } from "./types";
import { centsToInput, parseCents, parseCount } from "./format";

/** Variant as typed in the form: amounts stay text until saved. `key` identifies the line on screen. */
export interface VariantDraft {
  readonly key: string;
  readonly id: string;
  readonly optionValues: readonly string[];
  readonly sku: string;
  readonly barcode: string;
  readonly price: string;
  readonly compareAt: string;
  readonly cost: string;
  readonly weight: string;
  readonly trackInventory: boolean;
  readonly allowBackorder: boolean;
  readonly stock: number;
  readonly initialStock: string;
}

export interface ProductDraft {
  readonly version: number;
  readonly handle: string;
  readonly title: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: string;
  readonly status: ProductStatus;
  readonly productType: string;
  readonly vendor: string;
  readonly tags: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly options: readonly ProductOption[];
  readonly variants: readonly VariantDraft[];
  readonly media: readonly ProductMedia[];
  readonly collectionIds: readonly string[];
}

const keyOf = (values: readonly string[]): string => JSON.stringify(values);

const BLANK_VARIANT: VariantDraft = {
  key: keyOf([]), id: "", optionValues: [], sku: "", barcode: "", price: "", compareAt: "", cost: "", weight: "0",
  trackInventory: true, allowBackorder: false, stock: 0, initialStock: "0",
};

export const BLANK_PRODUCT: ProductDraft = {
  version: 0, handle: "", title: "", tagline: "", description: "", highlights: "", status: "draft", productType: "", vendor: "NUZO",
  tags: "", seoTitle: "", seoDescription: "", options: [], variants: [BLANK_VARIANT], media: [], collectionIds: [],
};

function variantDraft(variant: Variant): VariantDraft {
  return {
    ...variant,
    key: variant.id,
    sku: variant.sku ?? "",
    price: centsToInput(variant.priceCents),
    compareAt: centsToInput(variant.compareAtCents),
    cost: centsToInput(variant.costCents),
    weight: String(variant.weightGrams),
    initialStock: "0",
  };
}

export function toDraft(product: Product): ProductDraft {
  const { version, handle, title, tagline, description, status, productType, vendor, seoTitle, seoDescription, options, media, collectionIds } = product;
  return {
    version, handle, title, tagline, description, status, productType, vendor, seoTitle, seoDescription, options, media, collectionIds,
    highlights: product.highlights.join("\n"),
    tags: product.tags.join(", "),
    variants: product.variants.map(variantDraft),
  };
}

/** Every combination of the options' values: one empty one without options. */
export function combinations(options: readonly ProductOption[]): readonly (readonly string[])[] {
  return options.reduce<readonly (readonly string[])[]>(
    (rows, option) => rows.flatMap((row) => option.values.map((value) => [...row, value.name])),
    [[]],
  );
}

const filled = (options: readonly ProductOption[]): readonly ProductOption[] => options.filter((option) => option.values.length > 0);
const without = (values: readonly string[], column: number): readonly string[] => values.filter((_, index) => index !== column);

/**
 * Finds the saved variant that a combination continues when a whole option appears or
 * disappears: "Rose" becomes "Rose / S", and back. Each variant is handed over once.
 */
function successor(draft: ProductDraft, options: readonly ProductOption[]): (values: readonly string[]) => VariantDraft | undefined {
  const [before, after] = [filled(draft.options), filled(options)];
  const added = after.length - before.length;
  const longer = added > 0 ? after : before;
  const shorter = added > 0 ? before : after;
  const column = longer.findIndex((option, index) => option !== shorter[index]);
  const used = new Set<string>();
  return (values) => {
    if (Math.abs(added) !== 1) return undefined;
    const wanted = keyOf(added > 0 ? without(values, column) : values);
    const found = draft.variants.find((variant) => !used.has(variant.key) && keyOf(added > 0 ? variant.optionValues : without(variant.optionValues, column)) === wanted);
    // One successor per combination of the shorter side.
    if (!found || used.has(wanted)) return undefined;
    used.add(found.key).add(wanted);
    return found;
  };
}

/**
 * The product with other options. Variants that still exist keep their details; new ones
 * copy the price and settings of the first. Options without a value are left out of the
 * combinations until they get one.
 */
export function withOptions(draft: ProductDraft, options: readonly ProductOption[]): ProductDraft {
  const model = draft.variants[0] ?? BLANK_VARIANT;
  const existing = new Map(draft.variants.map((variant) => [keyOf(variant.optionValues), variant]));
  const inherit = successor(draft, options);
  const variants = combinations(filled(options)).map((optionValues) => {
    const heir = inherit(optionValues);
    if (heir) return { ...heir, optionValues };
    return existing.get(keyOf(optionValues)) ?? { ...model, key: crypto.randomUUID(), id: "", optionValues, sku: "", barcode: "", stock: 0, initialStock: "0" };
  });
  const names = new Set(options.flatMap((option) => option.values.map((value) => value.name)));
  const media = draft.media.map((item) => (names.has(item.optionValue) ? item : { ...item, optionValue: "" }));
  return { ...draft, options, variants, media };
}

/** Renames a value everywhere at once, so that its variants are not recreated from scratch. */
export function renameValue(draft: ProductDraft, optionIndex: number, from: string, to: string): ProductDraft {
  const column = filled(draft.options.slice(0, optionIndex)).length;
  return {
    ...draft,
    options: draft.options.map((option, index) =>
      index === optionIndex ? { ...option, values: option.values.map((value) => (value.name === from ? { ...value, name: to } : value)) } : option,
    ),
    variants: draft.variants.map((variant) =>
      variant.optionValues[column] === from ? { ...variant, optionValues: variant.optionValues.with(column, to) } : variant,
    ),
    media: draft.media.map((item) => (item.optionValue === from ? { ...item, optionValue: to } : item)),
  };
}

const lines = (text: string, separator: string): readonly string[] =>
  text.split(separator).map((part) => part.trim()).filter(Boolean);

export type Payload = { readonly ok: true; readonly body: object } | { readonly ok: false; readonly fields: Record<string, string> };

/** What the API expects, or the fields whose text is not a number. */
export function toPayload(draft: ProductDraft): Payload {
  const fields: Record<string, string> = {};
  const amount = (field: string, text: string): number | null => {
    if (text.trim() === "") return null;
    const cents = parseCents(text);
    if (cents === null) fields[field] = "Montant invalide.";
    return cents;
  };
  const count = (field: string, text: string): number => {
    const value = parseCount(text || "0");
    if (value === null) fields[field] = "Nombre entier attendu.";
    return value ?? 0;
  };
  const variants = draft.variants.map((variant, index) => {
    const at = `variants.${index}`;
    if (variant.price.trim() === "") fields[`${at}.priceCents`] = "Indiquez un prix.";
    return {
      id: variant.id, optionValues: variant.optionValues, sku: variant.sku, barcode: variant.barcode,
      priceCents: amount(`${at}.priceCents`, variant.price) ?? 0,
      compareAtCents: amount(`${at}.compareAtCents`, variant.compareAt),
      costCents: amount(`${at}.costCents`, variant.cost),
      weightGrams: count(`${at}.weightGrams`, variant.weight),
      trackInventory: variant.trackInventory, allowBackorder: variant.allowBackorder,
      initialStock: count(`${at}.initialStock`, variant.initialStock),
    };
  });
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, body: { ...draft, highlights: lines(draft.highlights, "\n"), tags: lines(draft.tags, ","), variants } };
}
