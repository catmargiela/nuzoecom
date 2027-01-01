import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * Life of an order, in the order the shop moves it forward.
 * "paid" is set by the Stripe webhook; every later step is set from the back office.
 */
export const ORDER_STATUSES = [
  "paid",
  "processing",
  "shipped",
  "delivered",
  "return_requested",
  "returned",
  "refunded",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orderStatus = pgEnum("order_status", ORDER_STATUSES);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey(),
    /** Short number shown to the customer ("Commande n° 1024"). */
    number: serial("number").notNull().unique(),
    stripeSessionId: text("stripe_session_id").notNull().unique(),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    /**
     * Google account (lowercased) that was signed in at checkout. Null for guest orders:
     * the payment e-mail is typed freely, so it never grants access to an order.
     */
    accountEmail: text("account_email"),
    email: text("email").notNull(),
    customerName: text("customer_name").notNull(),
    phone: text("phone"),
    shippingLine1: text("shipping_line1").notNull(),
    shippingLine2: text("shipping_line2"),
    shippingPostalCode: text("shipping_postal_code").notNull(),
    shippingCity: text("shipping_city").notNull(),
    shippingCountry: text("shipping_country").notNull(),
    subtotalCents: integer("subtotal_cents").notNull(),
    shippingCents: integer("shipping_cents").notNull(),
    /** No foreign key: the order outlives the discount. */
    discountId: uuid("discount_id"),
    discountCode: text("discount_code"),
    /** Taken off the subtotal; 0 for a code that offers shipping. */
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    currency: text("currency").notNull(),
    status: orderStatus("status").notNull().default("paid"),
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    /** Back-office only, never shown to the customer. */
    adminNote: text("admin_note"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("orders_account_email_idx").on(table.accountEmail, table.createdAt),
    check("orders_amounts_check", sql`${table.subtotalCents} >= 0 AND ${table.shippingCents} >= 0 AND ${table.totalCents} >= 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productSlug: text("product_slug").notNull(),
    colorId: text("color_id").notNull(),
    /** Variant sold, whose stock it came from. Column added by the backend's migration 0008. */
    variantId: uuid("variant_id"),
    /** True when the units were taken off tracked stock: only those come back on a return (0008). */
    stockTaken: boolean("stock_taken").notNull().default(false),
    /** Name as paid, kept even if the catalog changes later. */
    name: text("name").notNull(),
    unitCents: integer("unit_cents").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (table) => [
    index("order_items_order_id_idx").on(table.orderId),
    check("order_items_quantity_check", sql`${table.quantity} > 0`),
    check("order_items_unit_check", sql`${table.unitCents} >= 0`),
  ],
);

/** Status history of an order; also feeds the customer's notifications. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatus("status").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (table) => [index("order_events_order_id_idx").on(table.orderId, table.createdAt)],
);

/**
 * Paid sessions the webhook could not turn into an order (missing data, amounts that
 * do not add up). Kept so no payment is lost; the back office lists them for review.
 */
export const failedCheckouts = pgTable("failed_checkouts", {
  stripeSessionId: text("stripe_session_id").primaryKey(),
  /** Short code without personal data, e.g. "missing_address". */
  reason: text("reason").notNull(),
  createdAt: createdAt(),
});

/** One row per signed-in customer, keyed by their Google e-mail (lowercased). */
export const GENDERS = ["female", "male", "other", "unspecified"] as const;
export type Gender = (typeof GENDERS)[number];
export const gender = pgEnum("gender", GENDERS);

export const customers = pgTable("customers", {
  email: text("email").primaryKey(),
  /** Notifications created after this moment are shown as unread. */
  notificationsSeenAt: timestamp("notifications_seen_at", { withTimezone: true }),
  /** Back-office notifications (new orders, returns, messages) created after this moment are unread. */
  adminNotificationsSeenAt: timestamp("admin_notifications_seen_at", { withTimezone: true }),
  /** Profile. Null: not given, or "prefer not to say" (profileCompletedAt tells which). */
  firstName: text("first_name"),
  lastName: text("last_name"),
  birthDate: date("birth_date"),
  gender: gender("gender"),
  /** Set once the customer saved the profile form, even with every field left out. */
  profileCompletedAt: timestamp("profile_completed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Saved delivery addresses; at most one is the default. */
export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountEmail: text("account_email").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    phone: text("phone").notNull(),
    line1: text("line1").notNull(),
    line2: text("line2"),
    postalCode: text("postal_code").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [index("addresses_account_email_idx").on(table.accountEmail)],
);

export const SUPPORT_STATUSES = ["open", "answered", "closed"] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export const supportStatus = pgEnum("support_status", SUPPORT_STATUSES);

/** Messages sent from "Nous contacter"; the shop answers from the back office. */
export const supportRequests = pgTable(
  "support_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountEmail: text("account_email").notNull(),
    orderNumber: integer("order_number"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: supportStatus("status").notNull().default("open"),
    reply: text("reply"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [index("support_requests_account_email_idx").on(table.accountEmail, table.createdAt)],
);

/**
 * Fixed-window counters (one row per key, e.g. "checkout:<email>"), to cap how often
 * an account can do costly things. One row per key keeps the table small.
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  count: integer("count").notNull().default(1),
});

/** Favourites of signed-in customers, mirrored from their browser so the shop can see them. */
export const wishlistItems = pgTable(
  "wishlist_items",
  {
    accountEmail: text("account_email").notNull(),
    productSlug: text("product_slug").notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.accountEmail, table.productSlug] })],
);

/**
 * Former back office's changes to the catalog of the code. No longer read by the shop: the
 * catalog is in the tables of catalog-schema.ts, which took these values at import.
 */
export const productSettings = pgTable(
  "product_settings",
  {
    slug: text("slug").primaryKey(),
    name: text("name"),
    tagline: text("tagline"),
    description: text("description"),
    highlights: text("highlights").array(),
    priceCents: integer("price_cents"),
    /** Former price shown struck through (promotion). Must be above the price. */
    compareAtCents: integer("compare_at_cents"),
    /** Units left; null means stock is not tracked. */
    stock: integer("stock"),
    hidden: boolean("hidden").notNull().default(false),
    isNew: boolean("is_new"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      "product_settings_values_check",
      sql`(${table.priceCents} IS NULL OR ${table.priceCents} > 0) AND (${table.compareAtCents} IS NULL OR ${table.compareAtCents} > 0) AND (${table.stock} IS NULL OR ${table.stock} >= 0)`,
    ),
  ],
);

/**
 * Reviews left by customers on products they received. One per account and product;
 * the back office can hide one (insulting, off-topic) without deleting it.
 */
export const productReviews = pgTable(
  "product_reviews",
  {
    id: serial("id").primaryKey(),
    productSlug: text("product_slug").notNull(),
    accountEmail: text("account_email").notNull(),
    /** Shown publicly: first name and initial ("Camille D."). */
    authorName: text("author_name").notNull(),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    hidden: boolean("hidden").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("product_reviews_account_product_uq").on(table.accountEmail, table.productSlug),
    index("product_reviews_product_idx").on(table.productSlug, table.createdAt),
    check("product_reviews_rating_check", sql`${table.rating} BETWEEN 1 AND 5`),
  ],
);

export const LOYALTY_REASONS = ["order", "order_reversed", "reward_used", "reward_refunded", "review"] as const;

export const loyaltyReason = pgEnum("loyalty_reason", LOYALTY_REASONS);

/**
 * Points of the withdrawn loyalty program: nothing reads or writes this table any more.
 * Kept so the past rows are not dropped by a migration without an explicit decision.
 */
export const loyaltyEntries = pgTable(
  "loyalty_entries",
  {
    id: serial("id").primaryKey(),
    accountEmail: text("account_email").notNull(),
    points: integer("points").notNull(),
    reason: loyaltyReason("reason").notNull(),
    orderId: uuid("order_id").references(() => orders.id),
    reviewId: integer("review_id").references(() => productReviews.id),
    /**
     * Free-shipping reward reserved when the payment page opens.
     * Until the paid order claims it, the row only counts while `expiresAt` is in the future.
     */
    checkoutRef: uuid("checkout_ref"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index("loyalty_entries_account_idx").on(table.accountEmail, table.createdAt),
    uniqueIndex("loyalty_entries_order_reason_uq").on(table.orderId, table.reason),
    uniqueIndex("loyalty_entries_review_uq").on(table.reviewId),
    uniqueIndex("loyalty_entries_checkout_ref_uq").on(table.checkoutRef),
    check("loyalty_entries_points_check", sql`${table.points} <> 0`),
  ],
);

/** E-mails the shop sends: an alert to the shop, and order updates to the customer. */
export const EMAIL_KINDS = ["admin_new_order", "order_confirmation", "order_status", "support_reply"] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];
export const emailKind = pgEnum("email_kind", EMAIL_KINDS);

export const EMAIL_STATUSES = ["pending", "sending", "sent", "failed"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export const emailStatus = pgEnum("email_status", EMAIL_STATUSES);

/**
 * Outbox and history of e-mails. A row is written with the event that causes it (in the
 * same batch for new orders), then sent; the back office lists them and can resend.
 */
export const emails = pgTable(
  "emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: emailKind("kind").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    toAddress: text("to_address").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: emailStatus("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    /** Short error code of the last failed attempt (e.g. "EAUTH"), never the message. */
    lastError: text("last_error"),
    /** When a sender took the row: a "sending" row older than a few minutes is taken again. */
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index("emails_status_idx").on(table.status, table.createdAt),
    index("emails_created_idx").on(table.createdAt),
    // One alert and one confirmation per order, however often Stripe repeats the webhook.
    uniqueIndex("emails_order_kind_uq").on(table.orderId, table.kind).where(sql`${table.kind} <> 'order_status'`),
  ],
);

/**
 * What a signed-in customer keeps in the browser (cart, recently viewed), saved per
 * account so it follows them to another device or after signing out and back in.
 * Favourites live in wishlist_items. Contents are re-validated on every read.
 */
export const accountSnapshots = pgTable("account_snapshots", {
  accountEmail: text("account_email").primaryKey(),
  cart: jsonb("cart").notNull().default(sql`'[]'::jsonb`),
  recentlyViewed: jsonb("recently_viewed").notNull().default(sql`'[]'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * E-mail and password sign-in. The account itself is the e-mail, shared with Google
 * sign-in. Passwords are scrypt hashes; sign-in waits for the e-mail to be confirmed.
 */
export const passwordCredentials = pgTable("password_credentials", {
  email: text("email").primaryKey(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const AUTH_TOKEN_PURPOSES = ["verify_email", "reset_password"] as const;
export type AuthTokenPurpose = (typeof AUTH_TOKEN_PURPOSES)[number];
export const authTokenPurpose = pgEnum("auth_token_purpose", AUTH_TOKEN_PURPOSES);

/** One-time links sent by e-mail. Only a SHA-256 of the token is stored. */
export const authTokens = pgTable(
  "auth_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    purpose: authTokenPurpose("purpose").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [index("auth_tokens_email_idx").on(table.email, table.purpose)],
);
