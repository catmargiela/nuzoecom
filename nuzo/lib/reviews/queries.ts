import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, type Database } from "../db/client";
import { productReviews } from "../db/schema";

/** Cache tag of the published reviews, refreshed when one is added, hidden or shown. */
export const REVIEWS_TAG = "reviews";

export interface PublicReview {
  readonly id: number;
  readonly authorName: string;
  readonly rating: number;
  readonly body: string;
  /** ISO date: cached values must stay plain data. */
  readonly createdAt: string;
}

export interface ProductReviews {
  readonly count: number;
  /** Mean rating rounded to one decimal, or null without reviews. */
  readonly average: number | null;
  readonly reviews: readonly PublicReview[];
}

const NO_REVIEWS: ProductReviews = { count: 0, average: null, reviews: [] };

/** Published reviews of a product, newest first. A database error shows none and retries soon. */
export async function getProductReviews(slug: string): Promise<ProductReviews> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  const db = getDb();
  if (!db) {
    cacheLife("hours");
    return NO_REVIEWS;
  }
  try {
    const rows = await db
      .select({
        id: productReviews.id,
        authorName: productReviews.authorName,
        rating: productReviews.rating,
        body: productReviews.body,
        createdAt: productReviews.createdAt,
      })
      .from(productReviews)
      .where(and(eq(productReviews.productSlug, slug), eq(productReviews.hidden, false)))
      .orderBy(desc(productReviews.createdAt));
    cacheLife("hours");
    if (rows.length === 0) return NO_REVIEWS;
    const average = Math.round((rows.reduce((sum, row) => sum + row.rating, 0) / rows.length) * 10) / 10;
    return {
      count: rows.length,
      average,
      reviews: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    };
  } catch (cause: unknown) {
    cacheLife("seconds");
    console.error("[reviews] Reviews unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return NO_REVIEWS;
  }
}

export type ReviewEligibility = "eligible" | "already_reviewed" | "not_received";

/**
 * An order of this account holding the product, delivered at least once and still kept:
 * a cancelled, returned or refunded order does not entitle to a review.
 */
export function receivedProductCondition(email: string, slug: string) {
  return sql`EXISTS (
    SELECT 1 FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.account_email = ${email} AND oi.product_slug = ${slug}
      AND o.status NOT IN ('cancelled', 'returned', 'refunded')
      AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.status = 'delivered')
  )`;
}

/** Whether this account may review the product: received it, and has not reviewed it yet. */
export async function getReviewEligibility(db: Database, email: string, slug: string): Promise<ReviewEligibility> {
  const result = await db.execute(sql`
    SELECT
      EXISTS (SELECT 1 FROM product_reviews WHERE account_email = ${email} AND product_slug = ${slug}) AS reviewed,
      ${receivedProductCondition(email, slug)} AS received
  `);
  const row = result.rows[0];
  if (row?.reviewed === true) return "already_reviewed";
  return row?.received === true ? "eligible" : "not_received";
}

/** Products this account received (see receivedProductCondition) and has not reviewed yet. */
export async function listReviewableProducts(db: Database, email: string): Promise<string[]> {
  const result = await db.execute<{ slug: string }>(sql`
    SELECT DISTINCT oi.product_slug AS slug
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.account_email = ${email}
      AND o.status NOT IN ('cancelled', 'returned', 'refunded')
      AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.status = 'delivered')
      AND NOT EXISTS (SELECT 1 FROM product_reviews r WHERE r.account_email = ${email} AND r.product_slug = oi.product_slug)
    ORDER BY slug
  `);
  return result.rows.map((row) => row.slug);
}

export type AdminReview = typeof productReviews.$inferSelect;

/** Every review, newest first, hidden ones included: for the back office. */
export async function listAllReviews(db: Database, limit = 200): Promise<AdminReview[]> {
  return db.select().from(productReviews).orderBy(desc(productReviews.createdAt)).limit(limit);
}
