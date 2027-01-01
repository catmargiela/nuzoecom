import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type Stripe from "stripe";
import { priceCartFresh } from "../checkout/live-cart";
import { buildSessionParams } from "../checkout/session-params";
import * as schema from "../db/schema";
import { recordPaidSession } from "./record";

/*
 * Needs TEST_DATABASE_URL: a throwaway database migrated by the backend (`nuzo migrate`).
 * Everything created here is random, so the tests can run again on the same one.
 */
const url = process.env.TEST_DATABASE_URL;
const pool = new Pool({ connectionString: url });
const db = drizzle(pool, { schema });
const [productId, tracked, untracked] = [randomUUID(), randomUUID(), randomUUID()];
const handle = `test-${productId.slice(0, 8)}`;
const site = new URL("https://shop.example.test");

before(async () => {
  if (!url) return;
  const values = [{ name: "Rose", code: "rose", hex: "" }, { name: "Noir", code: "noir", hex: "" }];
  await pool.query("INSERT INTO products (id, handle, title, status, options) VALUES ($1, $2, 'Pot', 'active', $3)", [
    productId, handle, JSON.stringify([{ name: "Couleur", values }]),
  ]);
  await pool.query(
    `INSERT INTO product_variants (id, product_id, position, option_values, price_cents, track_inventory, stock)
     VALUES ($1, $3, 0, '{Rose}', 1490, true, 5), ($2, $3, 1, '{Noir}', 1590, false, 0)`,
    [tracked, untracked, productId],
  );
});
after(() => pool.end());

interface Paid {
  readonly session: Stripe.Checkout.Session;
  readonly items: Stripe.LineItem[];
}

/** What Stripe sends back, as JSON, once the session built by the checkout is paid. */
async function paid(lines: readonly { colorId: string; quantity: number }[]): Promise<Paid> {
  const priced = await priceCartFresh(db, lines.map((line) => ({ slug: handle, ...line })));
  assert.ok(priced.ok);
  const { subtotalCents } = priced.cart;
  const params = buildSessionParams(priced.cart, site, "cus_test", "camille@example.test");
  const address = { line1: "1 rue", postal_code: "06000", city: "Nice", country: "FR" };
  return JSON.parse(JSON.stringify({
    session: {
      id: `cs_${randomUUID()}`, metadata: params.metadata, payment_status: "paid", currency: "eur", payment_intent: null,
      amount_subtotal: subtotalCents, amount_total: subtotalCents + 490, total_details: { amount_shipping: 490 },
      customer_details: { email: "camille@example.test", phone: null },
      collected_information: { shipping_details: { name: "Camille", address } },
    },
    items: params.line_items?.map(({ quantity, price_data: price }) => ({
      quantity,
      description: price?.product_data?.name,
      price: { unit_amount: price?.unit_amount, product: { metadata: price?.product_data?.metadata } },
    })),
  }));
}

const stockOf = async (id: string): Promise<unknown> => (await pool.query("SELECT stock FROM product_variants WHERE id = $1", [id])).rows[0]?.stock;

test("a sale takes its units once, off the colour sold only, and is logged", { skip: !url }, async () => {
  const { session, items } = await paid([{ colorId: "rose", quantity: 2 }, { colorId: "noir", quantity: 1 }]);
  assert.equal(await recordPaidSession(db, session, items), "recorded");
  assert.equal(await recordPaidSession(db, session, items), "duplicate");
  assert.equal(await stockOf(tracked), 3);
  assert.equal(await stockOf(untracked), 0);
  const sold = await pool.query(
    `SELECT i.color_id, i.name, i.stock_taken, i.variant_id FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.stripe_session_id = $1 ORDER BY i.color_id`,
    [session.id],
  );
  assert.deepEqual(sold.rows, [
    { color_id: "noir", name: "Pot — Noir", stock_taken: false, variant_id: untracked },
    { color_id: "rose", name: "Pot — Rose", stock_taken: true, variant_id: tracked },
  ]);
  const log = await pool.query("SELECT delta, stock_after, reason FROM inventory_adjustments WHERE variant_id = ANY($1)", [[tracked, untracked]]);
  assert.deepEqual(log.rows, [{ delta: -2, stock_after: 3, reason: "order_sold" }]);
});

test("payment is refused above the stock of the colour, even if another has more", { skip: !url }, async () => {
  const order = (colorId: string, quantity: number) => priceCartFresh(db, [{ slug: handle, colorId, quantity }]);
  assert.deepEqual(await order("rose", 9), { ok: false, reason: "stock", name: "Pot — Rose" });
  assert.equal((await order("noir", 9)).ok, true);
});

test("two payments at once are both recorded, and the stock tells how many are owed", { skip: !url }, async () => {
  const both = await Promise.all([paid([{ colorId: "rose", quantity: 3 }]), paid([{ colorId: "rose", quantity: 3 }])]);
  const results = await Promise.all(both.map(({ session, items }) => recordPaidSession(db, session, items)));
  assert.deepEqual(results, ["recorded", "recorded"]);
  assert.equal(await stockOf(tracked), -3);
});
