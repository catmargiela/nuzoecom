import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { parseCartLines } from "../cart/cart-lines";
import { accountSnapshots, addresses, customers, orders, passwordCredentials, productReviews, supportRequests, wishlistItems } from "../db/schema";

export interface CustomerSummary {
  readonly email: string;
  readonly firstSeen: Date;
  readonly lastSeen: Date;
  readonly orderCount: number;
  readonly spentCents: number;
  readonly openReturns: number;
}

const toNumber = (value: unknown): number => (typeof value === "number" ? value : Number(value ?? 0)) || 0;
const toDate = (value: unknown): Date => (value instanceof Date ? value : new Date(String(value)));

/**
 * Every known account: anyone who signed in, ordered, saved an address, wrote to us or
 * kept a favourite. Raw rows from the driver are typed `unknown` and converted here.
 */
export async function listCustomers(db: Database, search: string): Promise<CustomerSummary[]> {
  const term = search.trim().toLowerCase().slice(0, 100);
  const pattern = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const result = await db.execute(sql`
    WITH seen AS (
      SELECT email, created_at AS at FROM customers
      UNION ALL SELECT account_email, created_at FROM orders WHERE account_email IS NOT NULL
      UNION ALL SELECT account_email, created_at FROM addresses
      UNION ALL SELECT account_email, created_at FROM support_requests
      UNION ALL SELECT account_email, created_at FROM wishlist_items
      UNION ALL SELECT account_email, updated_at FROM account_snapshots
    )
    SELECT s.email,
           min(s.at) AS first_seen,
           max(s.at) AS last_seen,
           (SELECT count(*) FROM orders o WHERE o.account_email = s.email) AS order_count,
           (SELECT coalesce(sum(o.total_cents), 0) FROM orders o
             WHERE o.account_email = s.email AND o.status NOT IN ('refunded', 'cancelled')) AS spent_cents,
           (SELECT count(*) FROM orders o
             WHERE o.account_email = s.email AND o.status = 'return_requested') AS open_returns
    FROM seen s
    WHERE ${term === ""} OR s.email LIKE ${pattern}
    GROUP BY s.email
    ORDER BY max(s.at) DESC
    LIMIT 500
  `);
  return result.rows.map((row) => ({
    email: String(row.email),
    firstSeen: toDate(row.first_seen),
    lastSeen: toDate(row.last_seen),
    orderCount: toNumber(row.order_count),
    spentCents: toNumber(row.spent_cents),
    openReturns: toNumber(row.open_returns),
  }));
}

/** Everything the shop holds about one account. */
export async function getCustomerFile(db: Database, email: string) {
  const [customerOrders, customerAddresses, requests, favourites, [snapshot], reviews, [account], [password]] = await Promise.all([
    db
      .select({
        id: orders.id,
        number: orders.number,
        status: orders.status,
        totalCents: orders.totalCents,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.accountEmail, email))
      .orderBy(desc(orders.createdAt)),
    db.select().from(addresses).where(eq(addresses.accountEmail, email)).orderBy(desc(addresses.isDefault)),
    db.select().from(supportRequests).where(eq(supportRequests.accountEmail, email)).orderBy(desc(supportRequests.createdAt)),
    db.select().from(wishlistItems).where(eq(wishlistItems.accountEmail, email)).orderBy(asc(wishlistItems.createdAt)),
    db.select().from(accountSnapshots).where(eq(accountSnapshots.accountEmail, email)),
    db.select().from(productReviews).where(eq(productReviews.accountEmail, email)).orderBy(desc(productReviews.createdAt)),
    db.select().from(customers).where(eq(customers.email, email)),
    db.select({ verifiedAt: passwordCredentials.emailVerifiedAt }).from(passwordCredentials).where(eq(passwordCredentials.email, email)),
  ]);
  return {
    orders: customerOrders,
    addresses: customerAddresses,
    requests,
    favourites,
    reviews,
    /** The cart and history saved from the customer's browser (re-validated: stored as raw JSON). */
    cart: parseCartLines(snapshot?.cart),
    recentlyViewed: Array.isArray(snapshot?.recentlyViewed)
      ? snapshot.recentlyViewed.filter((slug: unknown): slug is string => typeof slug === "string")
      : [],
    savedAt: snapshot?.updatedAt ?? null,
    signedUpAt: account?.createdAt ?? null,
    profile: account
      ? { firstName: account.firstName, lastName: account.lastName, birthDate: account.birthDate, gender: account.gender, completedAt: account.profileCompletedAt }
      : null,
    /** E-mail and password sign-in: null if none, otherwise whether the address is confirmed. */
    passwordConfirmed: password ? password.verifiedAt !== null : null,
  };
}
