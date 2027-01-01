import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createStaffTicket, isStaffTicket } from "./staff-ticket";

const saved = process.env.AUTH_SECRET;
before(() => { process.env.AUTH_SECRET = "test-only"; });
after(() => {
  if (saved === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = saved;
});

test("a ticket opens one account, for a moment", () => {
  const now = 1_800_000_000_000;
  const ticket = createStaffTicket("a@example.test", now);
  assert.ok(ticket);
  assert.equal(isStaffTicket("a@example.test", ticket, now + 1000), true);
  assert.equal(isStaffTicket("b@example.test", ticket, now + 1000), false);
  assert.equal(isStaffTicket("a@example.test", ticket, now + 31_000), false);
  assert.equal(isStaffTicket("a@example.test", ticket.replace(/^\d+/, String(now + 20_000)), now), false);
  for (const forged of [null, undefined, "", "x", `${now + 1000}.${"0".repeat(64)}`]) assert.equal(isStaffTicket("a@example.test", forged, now), false);
});

test("without a secret nothing is accepted", () => {
  const ticket = createStaffTicket("a@example.test");
  delete process.env.AUTH_SECRET;
  assert.equal(createStaffTicket("a@example.test"), null);
  assert.equal(isStaffTicket("a@example.test", ticket), false);
  process.env.AUTH_SECRET = "test-only";
});
