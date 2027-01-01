import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type Stripe from "stripe";
import { priceCartFresh } from "../checkout/live-cart";
import { quoteCheckout } from "../checkout/quote";
import { buildSessionParams } from "../checkout/session-params";
import { totalsOf } from "../checkout/totals";
import { findDiscount } from "../discounts/find";
import { readSettings } from "../settings/read";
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
const buyer = `camille-${productId.slice(0, 8)}@example.test`;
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
async function paid(lines: readonly { colorId: string; quantity: number }[], code: string | null = null): Promise<Paid> {
  const cart = lines.map((line) => ({ slug: handle, ...line }));
  const priced = await priceCartFresh(db, cart);
  assert.ok(priced.ok);
  const found = code ? await findDiscount(db, code, buyer, priced.cart.subtotalCents) : null;
  const shown = totalsOf(priced.cart.subtotalCents, await readSettings(db), found?.ok ? found.discount : null);
  const quoted = await quoteCheckout(db, buyer, cart, { code, totalCents: shown.totalCents });
  assert.ok(quoted.ok);
  const { totals } = quoted.quote;
  const couponId = totals.discountCents > 0 ? "coupon_test" : null;
  const params = buildSessionParams({ quote: quoted.quote, siteUrl: site, customerId: "cus_test", accountEmail: buyer, couponId });
  assert.equal(params.discounts?.[0]?.coupon, couponId ?? undefined);
  assert.equal(params.shipping_options?.[0]?.shipping_rate_data?.fixed_amount?.amount, totals.shippingCents);
  const address = { line1: "1 rue", postal_code: "06000", city: "Nice", country: "FR" };
  return JSON.parse(JSON.stringify({
    session: {
      id: `cs_${randomUUID()}`, metadata: params.metadata, payment_status: "paid", currency: "eur", payment_intent: null,
      amount_subtotal: totals.subtotalCents, amount_total: totals.totalCents, total_details: { amount_shipping: totals.shippingCents, amount_discount: totals.discountCents },
      customer_details: { email: buyer, phone: null },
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

/** A discount of its own per test; capitals, as the back office stores them. */
async function addDiscount(values: { kind: string; value: number; once?: boolean; limit?: number; min?: number; ends?: string }): Promise<string> {
  const code = `T${randomUUID().slice(0, 8).toUpperCase()}`;
  await pool.query(
    `INSERT INTO discounts (code, kind, value, once_per_customer, usage_limit, min_subtotal_cents, starts_at, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6, now() - interval '2 days', $7)`,
    [code, values.kind, values.value, values.once ?? false, values.limit ?? null, values.min ?? null, values.ends ?? null],
  );
  return code;
}

test("a discount is charged, recorded and counted", { skip: !url }, async () => {
  const code = await addDiscount({ kind: "percentage", value: 20, once: true });
  const { session, items } = await paid([{ colorId: "noir", quantity: 2 }], code);
  assert.equal(await recordPaidSession(db, session, items), "recorded");
  const order = await pool.query("SELECT subtotal_cents, discount_code, discount_cents, shipping_cents, total_cents FROM orders WHERE stripe_session_id = $1", [session.id]);
  assert.deepEqual(order.rows, [{ subtotal_cents: 3180, discount_code: code, discount_cents: 636, shipping_cents: 490, total_cents: 3034 }]);
  assert.deepEqual(await findDiscount(db, code, buyer, 3180), { ok: false, error: "Vous avez déjà utilisé ce code." });
  assert.equal((await findDiscount(db, ` ${code.toLowerCase()} `, "other@example.test", 3180)).ok, true);
});

test("a code that offers shipping keeps its name on the order", { skip: !url }, async () => {
  const code = await addDiscount({ kind: "free_shipping", value: 0, limit: 1 });
  const { session, items } = await paid([{ colorId: "noir", quantity: 1 }], code);
  assert.equal(await recordPaidSession(db, session, items), "recorded");
  const order = await pool.query("SELECT discount_code, discount_cents, shipping_cents, total_cents FROM orders WHERE stripe_session_id = $1", [session.id]);
  assert.deepEqual(order.rows, [{ discount_code: code, discount_cents: 0, shipping_cents: 0, total_cents: 1590 }]);
  assert.equal((await findDiscount(db, code, "other@example.test", 1590)).ok, false, "the only use is taken");
});

test("an order whose amounts do not add up is set aside, not recorded", { skip: !url }, async () => {
  const code = await addDiscount({ kind: "fixed_amount", value: 500 });
  const { session, items } = await paid([{ colorId: "noir", quantity: 1 }], code);
  const wrong = { ...session, amount_total: (session.amount_total ?? 0) + 1 };
  assert.equal(await recordPaidSession(db, wrong, items), "needs_review");
});

test("codes that are over, unknown or below their minimum are refused", { skip: !url }, async () => {
  const over = await addDiscount({ kind: "percentage", value: 10, ends: new Date(Date.now() - 1000).toISOString() });
  const fromThirty = await addDiscount({ kind: "percentage", value: 10, min: 3000 });
  const check = (code: unknown, subtotal = 1590) => findDiscount(db, code, buyer, subtotal);
  assert.equal((await check(over)).ok, false);
  assert.equal((await check("NOPE-123")).ok, false);
  assert.equal((await check({ code: over })).ok, false);
  assert.equal((await check(fromThirty)).ok, false);
  assert.equal((await check(fromThirty, 3000)).ok, true);
});

test("payment never charges another total than the one on screen", { skip: !url }, async () => {
  const cart = [{ slug: handle, colorId: "noir", quantity: 1 }];
  const quote = (totalCents: unknown, lines: unknown = cart) => quoteCheckout(db, buyer, lines, { code: null, totalCents });
  assert.equal((await quote(2080)).ok, true);
  const refused = [await quote(1990), await quote("2080"), await quote(2080, [...cart, { slug: handle, colorId: "noir", quantity: 1 }])];
  assert.deepEqual(refused.map((result) => result.ok || result.reason), ["changed", "changed", "changed"]);
  const whole = await addDiscount({ kind: "percentage", value: 100 });
  const free = await quoteCheckout(db, buyer, cart, { code: whole, totalCents: 490 });
  assert.equal(free.ok, true, "shipping is still paid");
});

test("a code changed while on screen comes back as it stands now", { skip: !url }, async () => {
  const cart = [{ slug: handle, colorId: "noir", quantity: 1 }];
  const code = await addDiscount({ kind: "percentage", value: 20 });
  await pool.query("UPDATE discounts SET value = 10 WHERE code = $1", [code]);
  const first = await quoteCheckout(db, buyer, cart, { code, totalCents: 1272 + 490 });
  assert.ok(!first.ok && first.discount?.value === 10);
  const second = await quoteCheckout(db, buyer, cart, { code, totalCents: totalsOf(1590, await readSettings(db), first.discount).totalCents });
  assert.equal(second.ok, true);
});
