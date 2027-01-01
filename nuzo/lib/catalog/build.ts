import type { catalogCollections, catalogMedia, catalogMemberships, catalogProducts, catalogVariants } from "../db/catalog-schema";
import { inMenuOrder, isCategory, NEW_ARRIVALS } from "./categories";
import { CHOICE_PATTERN } from "./keys";
import type { Catalog, Choice, Product } from "./types";

type ProductRow = typeof catalogProducts.$inferSelect;
type VariantRow = typeof catalogVariants.$inferSelect;
type MediaRow = typeof catalogMedia.$inferSelect;

/** Rows as read from the database, each list already in display order. */
export interface CatalogRows {
  readonly products: readonly ProductRow[];
  readonly variants: readonly VariantRow[];
  readonly media: readonly MediaRow[];
  readonly collections: readonly (typeof catalogCollections.$inferSelect)[];
  readonly memberships: readonly (typeof catalogMemberships.$inferSelect)[];
}

/** From here up, the shop does not say how many are left. */
const FEW_LEFT = 5;

function groupBy<T>(rows: readonly T[], keyOf: (row: T) => string): ReadonlyMap<string, readonly T[]> {
  return Map.groupBy(rows, keyOf);
}

function valuesOf(product: ProductRow, variant: VariantRow) {
  return variant.optionValues.flatMap((name, index) => product.options[index]?.values.find((value) => value.name === name) ?? []);
}

/** "rose", or "rose~grand" with two options. The variant's own id when that is not usable as a key. */
function choiceKeys(product: ProductRow, variants: readonly VariantRow[]): readonly string[] {
  const keys = variants.map((variant) => valuesOf(product, variant).map((value) => value.code).join("~"));
  return keys.map((key, index) => {
    const usable = CHOICE_PATTERN.test(key) && keys.indexOf(key) === keys.lastIndexOf(key);
    return usable ? key : (variants[index]?.id ?? key);
  });
}

function toChoice(product: ProductRow, variant: VariantRow, id: string, media: readonly MediaRow[]): Choice {
  const limited = variant.trackInventory && !variant.allowBackorder;
  const own = media.filter((photo) => photo.optionValue !== "" && variant.optionValues.includes(photo.optionValue));
  const shared = media.filter((photo) => photo.optionValue === "");
  const photos = own.length + shared.length > 0 ? [...own, ...shared] : media;
  return {
    id,
    name: variant.optionValues.join(" / "),
    hex: valuesOf(product, variant).find((value) => value.hex !== "")?.hex ?? null,
    variantId: variant.id,
    priceCents: variant.priceCents,
    compareAtCents: variant.compareAtCents,
    // Without a price it was not finished in the back office: never given away.
    available: variant.priceCents > 0 && (!limited || variant.stock > 0),
    left: limited && variant.stock > 0 && variant.stock <= FEW_LEFT ? variant.stock : null,
    images: photos.map((photo) => photo.url),
  };
}

function labelOf(product: ProductRow): string {
  const names = product.options.map((option) => option.name);
  return names.length === 1 && names[0]?.toLowerCase() === "couleur" ? "Coloris" : names.join(" / ");
}

function toProduct(row: ProductRow, variants: readonly VariantRow[], media: readonly MediaRow[], isNew: boolean): Product | null {
  const keys = choiceKeys(row, variants);
  const [first, ...rest] = variants.map((variant, index) => toChoice(row, variant, keys[index] ?? variant.id, media));
  // The back office refuses a product without variants: nothing to sell, nothing to show.
  if (!first) return null;
  return {
    slug: row.handle,
    name: row.title,
    tagline: row.tagline,
    description: row.description,
    highlights: row.highlights,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    image: media[0]?.url ?? null,
    choiceLabel: labelOf(row),
    choices: [first, ...rest],
    isNew,
  };
}

/** Turns the back office's tables into the catalog the shop shows. */
export function buildCatalog(rows: CatalogRows): Catalog {
  const variants = groupBy(rows.variants, (row) => row.productId);
  const media = groupBy(rows.media, (row) => row.productId);
  const members = groupBy(rows.memberships, (row) => row.collectionId);
  const published = rows.collections.filter((collection) => collection.published);
  const arrivals = published.find((collection) => collection.handle === NEW_ARRIVALS);
  const isNew = new Set(members.get(arrivals?.id ?? "")?.map((member) => member.productId));

  const convert = (row: ProductRow): Product | readonly [] =>
    toProduct(row, variants.get(row.id) ?? [], media.get(row.id) ?? [], isNew.has(row.id)) ?? [];
  const onSale = rows.products.filter((row) => row.status === "active");
  const slugs = new Map(onSale.map((row) => [row.id, row.handle]));

  return {
    products: onSale.flatMap(convert),
    offSale: rows.products.filter((row) => row.status !== "active").flatMap(convert),
    collections: inMenuOrder(published, (collection) => collection.handle).map((collection) => ({
      slug: collection.handle,
      name: collection.title,
      description: collection.description,
      isCategory: isCategory(collection.handle),
      productSlugs: (members.get(collection.id) ?? []).flatMap((member) => slugs.get(member.productId) ?? []),
    })),
  };
}
