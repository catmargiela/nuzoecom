import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";

/** Mirrors the JSON of the Go API (backend/internal: staff/team.go, catalog/model.go, orders/model.go, orders/overview.go, orders/analytics.go, customers/model.go, support/store.go, reviews/reviews.go, mail/outbox.go, discounts/model.go, settings/settings.go). */
import type { Permission } from "./permissions";

export interface List<T> {
  readonly items: readonly T[];
  readonly total: number;
}

/** Answer to a right password: the passkey to create on the first sign-in, or to use. */
export type PasskeyStep =
  | { readonly passkey: "create"; readonly options: PublicKeyCredentialCreationOptionsJSON }
  | { readonly passkey: "get"; readonly options: PublicKeyCredentialRequestOptionsJSON };

export interface StaffUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly owner: boolean;
  /** Empty for an owner, who has them all. */
  readonly permissions: readonly Permission[];
}

export interface TeamMember extends StaffUser {
  readonly disabled: boolean;
  readonly hasPasskey: boolean;
  readonly lastSignIn: string | null;
  readonly createdAt: string;
}

export type OrderStatus =
  | "paid" | "processing" | "shipped" | "delivered" | "return_requested" | "returned" | "refunded" | "cancelled";

export interface OrderRow {
  readonly id: string;
  readonly number: number;
  readonly status: OrderStatus;
  readonly customerName: string;
  readonly email: string;
  readonly itemCount: number;
  readonly totalCents: number;
  readonly refundedCents: number;
  readonly createdAt: string;
}

export interface OrderItem {
  readonly id: string;
  readonly productSlug: string;
  readonly colorId: string;
  readonly name: string;
  readonly unitCents: number;
  readonly quantity: number;
  readonly imageUrl: string;
}

export interface OrderEvent {
  readonly id: string;
  readonly status: OrderStatus;
  readonly note: string | null;
  readonly staffEmail: string | null;
  readonly createdAt: string;
}

export interface Refund {
  readonly id: string;
  readonly amountCents: number;
  readonly status: "requested" | "processing" | "succeeded" | "failed";
  readonly errorCode: string;
  readonly note: string;
  readonly staffEmail: string;
  readonly createdAt: string;
}

export interface Order {
  readonly id: string;
  readonly number: number;
  readonly status: OrderStatus;
  readonly accountEmail: string | null;
  readonly email: string;
  readonly customerName: string;
  readonly phone: string | null;
  readonly shippingLine1: string;
  readonly shippingLine2: string | null;
  readonly shippingPostalCode: string;
  readonly shippingCity: string;
  readonly shippingCountry: string;
  readonly subtotalCents: number;
  readonly discountCode: string | null;
  readonly discountCents: number;
  readonly shippingCents: number;
  readonly totalCents: number;
  readonly currency: string;
  readonly carrier: string | null;
  readonly trackingNumber: string | null;
  readonly adminNote: string | null;
  readonly paymentIntentId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly items: readonly OrderItem[];
  readonly events: readonly OrderEvent[];
  readonly refunds: readonly Refund[];
  readonly nextStatuses: readonly OrderStatus[];
  readonly refundableCents: number;
}

export interface Overview {
  readonly days: readonly { readonly day: string; readonly orders: number; readonly salesCents: number }[];
  readonly previousCents: number;
  readonly previousOrders: number;
  readonly toPrepare: number;
  readonly toShip: number;
  readonly returns: number;
  readonly toRefund: number;
  readonly unsureRefunds: number;
  readonly failedCheckouts: number;
  readonly failedEmails: number;
  readonly openMessages: number;
  readonly lowStock: number;
}

export type ProductStatus = "draft" | "active" | "archived";

export interface ProductRow {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly status: ProductStatus;
  readonly productType: string;
  readonly vendor: string;
  readonly imageUrl: string;
  readonly variantCount: number;
  readonly stock: number;
  readonly tracksStock: boolean;
  readonly minPriceCents: number;
  readonly updatedAt: string;
}

export interface OptionValue {
  readonly name: string;
  readonly code: string;
  readonly hex: string;
}

export interface ProductOption {
  readonly name: string;
  readonly values: readonly OptionValue[];
}

export interface Variant {
  readonly id: string;
  readonly optionValues: readonly string[];
  readonly sku: string | null;
  readonly barcode: string;
  readonly priceCents: number;
  readonly compareAtCents: number | null;
  readonly costCents: number | null;
  readonly weightGrams: number;
  readonly trackInventory: boolean;
  readonly allowBackorder: boolean;
  readonly stock: number;
}

export interface ProductMedia {
  readonly url: string;
  readonly alt: string;
  readonly optionValue: string;
}

export interface Product {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly status: ProductStatus;
  readonly productType: string;
  readonly vendor: string;
  readonly tags: readonly string[];
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly options: readonly ProductOption[];
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly variants: readonly Variant[];
  readonly media: readonly ProductMedia[];
  readonly collectionIds: readonly string[];
}

export interface Collection {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly description: string;
  readonly imageUrl: string;
  readonly published: boolean;
  readonly version: number;
  readonly productCount: number;
  readonly updatedAt: string;
}

export interface CollectionDetail extends Collection {
  readonly productIds: readonly string[];
}

/** What an import did, or would do. */
export interface ImportReport {
  readonly created: number;
  readonly updated: number;
  readonly unchanged: number;
  readonly changes: readonly { readonly title: string; readonly details: readonly string[] }[];
  readonly ignoredColumns: readonly string[];
}

export interface InventoryRow {
  readonly variantId: string;
  readonly productId: string;
  readonly productTitle: string;
  readonly optionValues: readonly string[];
  readonly sku: string | null;
  readonly trackInventory: boolean;
  readonly allowBackorder: boolean;
  readonly stock: number;
}

export interface Adjustment {
  readonly id: number;
  readonly delta: number;
  readonly stockAfter: number;
  readonly reason: string;
  readonly note: string;
  readonly staffEmail: string;
  readonly createdAt: string;
}

export interface FailedCheckout {
  readonly stripeSessionId: string;
  readonly reason: string;
  readonly createdAt: string;
}

export interface Email {
  readonly id: string;
  readonly kind: string;
  readonly orderId: string | null;
  readonly toAddress: string;
  readonly subject: string;
  readonly body: string;
  readonly status: "pending" | "sending" | "sent" | "failed";
  readonly attempts: number;
  readonly lastError: string | null;
  readonly sentAt: string | null;
  readonly createdAt: string;
}

export interface Analytics extends Pick<Overview, "days" | "previousCents" | "previousOrders"> {
  readonly firstOrders: number;
  readonly returningOrders: number;
  readonly refundedCents: number;
  readonly products: readonly {
    readonly productId: string | null;
    readonly name: string;
    readonly imageUrl: string;
    readonly quantity: number;
    readonly salesCents: number;
  }[];
}

export interface CustomerRow {
  readonly email: string;
  readonly name: string;
  readonly hasAccount: boolean;
  readonly orderCount: number;
  /** Without cancelled and refunded ones. */
  readonly keptOrders: number;
  readonly spentCents: number;
  readonly firstSeen: string;
  readonly lastSeen: string;
}

export interface CustomerProduct {
  readonly slug: string;
  /** Empty once the product is gone. */
  readonly id: string;
  readonly title: string;
  readonly imageUrl: string;
}

export interface Customer extends CustomerRow {
  readonly birthDate: string | null;
  readonly gender: "female" | "male" | "other" | "unspecified" | null;
  readonly phone: string | null;
  /** Null without a password. */
  readonly passwordConfirmed: boolean | null;
  readonly points: number;
  readonly note: string;
  readonly addresses: readonly {
    readonly id: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly phone: string;
    readonly line1: string;
    readonly line2: string | null;
    readonly postalCode: string;
    readonly city: string;
    readonly country: string;
    readonly isDefault: boolean;
  }[];
  readonly orders: readonly (Pick<OrderRow, "id" | "number" | "status" | "totalCents" | "createdAt"> & { readonly guest: boolean })[];
  readonly messages: readonly Pick<SupportMessage, "id" | "subject" | "status" | "createdAt">[];
  readonly reviews: readonly Pick<Review, "id" | "productTitle" | "rating" | "body" | "hidden" | "createdAt">[];
  readonly favourites: readonly CustomerProduct[];
  readonly cart: readonly (CustomerProduct & { readonly colorId: string; readonly quantity: number })[];
}

export type DiscountKind = "percentage" | "fixed_amount" | "free_shipping";
export type DiscountStatus = "active" | "scheduled" | "expired" | "used_up" | "disabled";

export interface DiscountInput {
  readonly code: string;
  readonly kind: DiscountKind;
  /** Percent, cents, or 0 for free shipping. */
  readonly value: number;
  readonly minSubtotalCents: number | null;
  readonly usageLimit: number | null;
  readonly oncePerCustomer: boolean;
  readonly enabled: boolean;
  readonly startsAt: string;
  readonly endsAt: string | null;
  readonly version: number;
}

export interface Discount extends DiscountInput {
  readonly id: string;
  readonly status: DiscountStatus;
  /** Without cancelled orders, as salesCents. */
  readonly usedCount: number;
  readonly salesCents: number;
  readonly createdAt: string;
}

export interface ShopSettingsInput {
  readonly contactEmail: string;
  readonly shippingCents: number;
  readonly freeShippingFromCents: number | null;
  readonly deliveryMinDays: number;
  readonly deliveryMaxDays: number;
  readonly announcements: readonly string[];
  readonly version: number;
}

export interface ShopSettings extends ShopSettingsInput {
  readonly updatedAt: string;
}

export type MessageStatus = "open" | "answered" | "closed";

export interface SupportMessage {
  readonly id: string;
  readonly accountEmail: string;
  readonly name: string;
  readonly orderNumber: number | null;
  readonly orderId: string | null;
  readonly subject: string;
  readonly message: string;
  readonly status: MessageStatus;
  readonly reply: string | null;
  readonly repliedAt: string | null;
  readonly createdAt: string;
}

export interface Review {
  readonly id: number;
  readonly productId: string | null;
  readonly productTitle: string;
  /** Empty without access to the customers. */
  readonly accountEmail: string;
  readonly authorName: string;
  readonly rating: number;
  readonly body: string;
  readonly hidden: boolean;
  readonly createdAt: string;
}
