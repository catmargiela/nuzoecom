import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

/*
 * The back office's catalog, as the shop reads it: only the columns it needs. These tables
 * belong to the migrations in backend/internal/db; kept out of schema.ts so that drizzle-kit
 * never tries to create or change them.
 */

interface StoredOption {
  readonly name: string;
  readonly values: readonly { readonly name: string; readonly code: string; readonly hex: string }[];
}

export const catalogProducts = pgTable("products", {
  id: uuid("id").primaryKey(),
  handle: text("handle").notNull(),
  title: text("title").notNull(),
  tagline: text("tagline").notNull(),
  description: text("description").notNull(),
  highlights: text("highlights").array().notNull(),
  status: text("status").notNull(),
  seoTitle: text("seo_title").notNull(),
  seoDescription: text("seo_description").notNull(),
  options: jsonb("options").$type<readonly StoredOption[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const catalogVariants = pgTable("product_variants", {
  id: uuid("id").primaryKey(),
  productId: uuid("product_id").notNull(),
  position: integer("position").notNull(),
  optionValues: text("option_values").array().notNull(),
  priceCents: integer("price_cents").notNull(),
  compareAtCents: integer("compare_at_cents"),
  trackInventory: boolean("track_inventory").notNull(),
  allowBackorder: boolean("allow_backorder").notNull(),
  stock: integer("stock").notNull(),
});

export const catalogMedia = pgTable("product_media", {
  id: uuid("id").primaryKey(),
  productId: uuid("product_id").notNull(),
  position: integer("position").notNull(),
  url: text("url").notNull(),
  optionValue: text("option_value").notNull(),
});

export const catalogCollections = pgTable("collections", {
  id: uuid("id").primaryKey(),
  handle: text("handle").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  published: boolean("published").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const catalogMemberships = pgTable(
  "collection_products",
  {
    collectionId: uuid("collection_id").notNull(),
    productId: uuid("product_id").notNull(),
    position: integer("position").notNull(),
  },
  (table) => [primaryKey({ columns: [table.collectionId, table.productId] })],
);

export const shopSettings = pgTable("shop_settings", {
  contactEmail: text("contact_email").notNull(),
  shippingCents: integer("shipping_cents").notNull(),
  freeShippingFromCents: integer("free_shipping_from_cents"),
  deliveryMinDays: integer("delivery_min_days").notNull(),
  deliveryMaxDays: integer("delivery_max_days").notNull(),
  announcements: text("announcements").array().notNull(),
});

export const discounts = pgTable("discounts", {
  id: uuid("id").primaryKey(),
  /** In capitals. */
  code: text("code").notNull(),
  kind: text("kind").$type<"percentage" | "fixed_amount" | "free_shipping">().notNull(),
  value: integer("value").notNull(),
  minSubtotalCents: integer("min_subtotal_cents"),
  usageLimit: integer("usage_limit"),
  oncePerCustomer: boolean("once_per_customer").notNull(),
  enabled: boolean("enabled").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
});
