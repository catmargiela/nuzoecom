import assert from "node:assert/strict";
import { test } from "node:test";
import { changesTotal, totalsOf, type Discount } from "./totals";

const FLAT = { shippingCents: 490, freeShippingFromCents: null };
const code = (kind: Discount["kind"], value: number, minSubtotalCents: number | null = null): Discount => ({ id: "d", code: "TEST", kind, value, minSubtotalCents });

test("totals add up with each kind of discount", () => {
  assert.deepEqual(totalsOf(2980, FLAT), { subtotalCents: 2980, discountCents: 0, shippingCents: 490, totalCents: 3470 });
  assert.deepEqual(totalsOf(2985, FLAT, code("percentage", 10)), { subtotalCents: 2985, discountCents: 299, shippingCents: 490, totalCents: 3176 });
  assert.equal(totalsOf(1490, FLAT, code("fixed_amount", 5000)).totalCents, 490);
  assert.equal(totalsOf(1490, FLAT, code("free_shipping", 0)).totalCents, 1490);
});

test("a code does nothing below its minimum", () => {
  assert.equal(totalsOf(2999, FLAT, code("percentage", 50, 3000)).totalCents, 3489);
  assert.equal(totalsOf(2999, FLAT, code("free_shipping", 0, 3000)).shippingCents, 490);
  assert.equal(totalsOf(3000, FLAT, code("percentage", 50, 3000)).discountCents, 1500);
});

test("free shipping counts what is left after the discount", () => {
  const settings = { shippingCents: 490, freeShippingFromCents: 3000 };
  assert.equal(totalsOf(3000, settings).shippingCents, 0);
  assert.equal(totalsOf(3000, settings, code("percentage", 10)).shippingCents, 490);
});

test("a code that saves nothing is told apart", () => {
  const reached = { shippingCents: 490, freeShippingFromCents: 1000 };
  assert.equal(changesTotal(1490, reached, code("free_shipping", 0)), false);
  assert.equal(changesTotal(1490, FLAT, code("free_shipping", 0)), true);
  assert.equal(changesTotal(1490, FLAT, code("percentage", 10, 3000)), false);
});
