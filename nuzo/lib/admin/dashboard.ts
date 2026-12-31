import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "../db/client";

/** What needs the shop's attention, shown on the dashboard and as menu badges. */
export interface AdminCounters {
  readonly toPrepare: number;
  readonly returns: number;
  readonly openRequests: number;
  readonly failedPayments: number;
}

/** Sales of one day, Paris time. */
export interface DailySales {
  /** "2026-12-31". */
  readonly day: string;
  readonly cents: number;
  readonly orders: number;
}

export interface AdminDashboard extends AdminCounters {
  readonly revenueTodayCents: number;
  readonly revenue30dCents: number;
  readonly orders30d: number;
  readonly customers: number;
  readonly shippedInTransit: number;
  /** The last 30 days, today included, oldest first; days without sales are there too. */
  readonly dailySales: readonly DailySales[];
}

const toNumber = (value: unknown): number => Number(value ?? 0) || 0;

/** Orders that count as sales (not refunded nor cancelled). */
const SOLD = sql`status NOT IN ('refunded', 'cancelled')`;

export async function getAdminCounters(db: Database): Promise<AdminCounters> {
  const result = await db.execute(sql`
    SELECT
      (SELECT count(*) FROM orders WHERE status IN ('paid', 'processing')) AS to_prepare,
      (SELECT count(*) FROM orders WHERE status IN ('return_requested', 'returned')) AS returns,
      (SELECT count(*) FROM support_requests WHERE status = 'open') AS open_requests,
      (SELECT count(*) FROM failed_checkouts) AS failed_payments
  `);
  const row = result.rows[0] ?? {};
  return {
    toPrepare: toNumber(row.to_prepare),
    returns: toNumber(row.returns),
    openRequests: toNumber(row.open_requests),
    failedPayments: toNumber(row.failed_payments),
  };
}

async function getDailySales(db: Database): Promise<DailySales[]> {
  const result = await db.execute(sql`
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day, coalesce(sum(o.total_cents), 0) AS cents, count(o.id) AS orders
    FROM generate_series(
      (now() AT TIME ZONE 'Europe/Paris')::date - 29,
      (now() AT TIME ZONE 'Europe/Paris')::date,
      interval '1 day'
    ) AS d(day)
    LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Europe/Paris')::date = d.day::date AND ${SOLD}
    GROUP BY d.day
    ORDER BY d.day
  `);
  return result.rows.map((row) => ({ day: String(row.day), cents: toNumber(row.cents), orders: toNumber(row.orders) }));
}

export async function getAdminDashboard(db: Database): Promise<AdminDashboard> {
  const [counters, dailySales, result] = await Promise.all([
    getAdminCounters(db),
    getDailySales(db),
    db.execute(sql`
      SELECT
        (SELECT count(*) FROM orders WHERE created_at >= now() - interval '30 days') AS orders_30d,
        (SELECT count(*) FROM customers) AS customers,
        (SELECT count(*) FROM orders WHERE status = 'shipped') AS in_transit
    `),
  ]);
  const row = result.rows[0] ?? {};
  return {
    ...counters,
    revenueTodayCents: dailySales.at(-1)?.cents ?? 0,
    revenue30dCents: dailySales.reduce((sum, day) => sum + day.cents, 0),
    orders30d: toNumber(row.orders_30d),
    customers: toNumber(row.customers),
    shippedInTransit: toNumber(row.in_transit),
    dailySales,
  };
}
