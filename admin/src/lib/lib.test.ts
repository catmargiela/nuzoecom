import { describe, expect, it } from "vitest";
import { scaleTop } from "./chart-scale";
import { blankDiscount, randomCode, toDiscountDraft, toDiscountInput } from "./discount-draft";
import { centsToInput, parseCents, parseCount } from "./format";
import { ApiError } from "./api";
import { importFailure, importSummary, lineProblems } from "./import-report";
import { oldestWindow } from "./oldest-window";
import { can, PERMISSIONS, togglePermission } from "./permissions";
import { BLANK_PRODUCT, combinations, renameValue, toPayload, withOptions, type ProductDraft } from "./product-draft";
import { toSettingsInput } from "./settings-draft";

const value = (name: string) => ({ name, code: "", hex: "" });
const color = { name: "Couleur", values: [value("Rose"), value("Ivoire")] };
const size = { name: "Taille", values: [value("S"), value("M")] };

describe("amounts", () => {
  it.each([["12,50", 1250], ["12.5", 1250], ["1 200", 120000], ["19,99 €", 1999], ["0", 0], ["1,999", null], ["-3", null], ["abc", null], ["", null]])(
    "reads %s", (text, cents) => expect(parseCents(text)).toBe(cents));
  it("writes them back", () => expect([centsToInput(1999), centsToInput(null)]).toEqual(["19,99", ""]));
  it("reads counts", () => expect([parseCount("-3"), parseCount("1.5"), parseCount("")]).toEqual([-3, null, null]));
});

describe("variants", () => {
  const base: ProductDraft = { ...BLANK_PRODUCT, variants: BLANK_PRODUCT.variants.map((variant) => ({ ...variant, id: "v1", price: "10", sku: "A" })) };
  it("combines every value", () => expect(combinations([color, size])).toEqual([["Rose", "S"], ["Rose", "M"], ["Ivoire", "S"], ["Ivoire", "M"]]));
  it("hands the saved variant to the first combination, and only its price to the others", () => {
    const { variants } = withOptions(base, [color]);
    expect(variants.map(({ id, price, sku, optionValues }) => ({ id, price, sku, optionValues }))).toEqual([
      { id: "v1", price: "10", sku: "A", optionValues: ["Rose"] }, { id: "", price: "10", sku: "", optionValues: ["Ivoire"] }]);
  });
  const saved: ProductDraft = { ...withOptions(base, [color]), media: [{ url: "/a", alt: "", optionValue: "Rose" }] };
  const withIds: ProductDraft = { ...saved, variants: saved.variants.map((variant, index) => ({ ...variant, id: `id${index}` })) };
  it("keeps variants when a value is added", () =>
    expect(withOptions(withIds, [{ ...color, values: [...color.values, value("Noir")] }]).variants.map((variant) => variant.id)).toEqual(["id0", "id1", ""]));
  it("keeps variants and pictures when a value is renamed", () => {
    const renamed = renameValue(withIds, 0, "Rose", "Blush");
    expect(renamed.variants.map((variant) => [variant.id, variant.optionValues[0]])).toEqual([["id0", "Blush"], ["id1", "Ivoire"]]);
    expect(renamed.media[0]?.optionValue).toBe("Blush");
  });
  it("hands stock over when an option appears or disappears", () => {
    const longer = withOptions(withIds, [...withIds.options, { name: "Finition", values: [{ name: "Mate", code: "", hex: "" }] }]);
    expect(longer.variants.map((variant) => variant.id)).toEqual(withIds.variants.map((variant) => variant.id));
    const wider = withOptions(longer, longer.options.with(-1, { name: "Finition", values: ["Mate", "Brillante"].map((name) => ({ name, code: "", hex: "" })) }));
    expect(wider.variants.filter((variant) => variant.id).map((variant) => variant.id)).toEqual(withIds.variants.map((variant) => variant.id));
    const back = withOptions(wider, wider.options.slice(0, -1));
    expect(back.variants.map((variant) => variant.id)).toEqual(withIds.variants.map((variant) => variant.id));
  });
  it("detaches pictures from a removed value", () => expect(withOptions(withIds, []).media[0]?.optionValue).toBe(""));
  it("reports what is not a number", () => {
    expect(toPayload(BLANK_PRODUCT)).toEqual({ ok: false, fields: { "variants.0.priceCents": "Indiquez un prix." } });
    expect(toPayload({ ...base, tags: "a, b,,", highlights: "x\n\ny" })).toMatchObject({ ok: true, body: { tags: ["a", "b"], highlights: ["x", "y"], variants: [{ priceCents: 1000, compareAtCents: null }] } });
  });
});

describe("chart scale", () => {
  it.each([[0, 1000], [1000, 1000], [1001, 2000], [8470, 10000], [20001, 50000], [100000, 100000]])("tops %s at %s", (max, top) => expect(scaleTop(max)).toBe(top));
});

describe("oldest orders", () => {
  it("always ends with enough rows", () => {
    for (let total = 0; total <= 2000; total++) {
      const { limit, page } = oldestWindow(total, 10);
      expect(total - (page - 1) * limit).toBeGreaterThanOrEqual(Math.min(total, 10));
      expect(page * limit).toBeGreaterThanOrEqual(total);
      expect(limit).toBeLessThanOrEqual(100);
    }
  });
});

describe("discounts", () => {
  const blank = { ...blankDiscount(new Date("2027-01-01T10:00:00Z")), code: "TEST" };

  it("sends amounts in cents and empty limits as null", () => {
    const checked = toDiscountInput({ ...blank, kind: "fixed_amount", value: "5,50", minimum: "30" }, 2);
    expect(checked).toMatchObject({ ok: true, input: { value: 550, minSubtotalCents: 3000, usageLimit: null, endsAt: null, version: 2, startsAt: "2027-01-01T10:00:00.000Z" } });
  });

  it("opens a saved discount as it was typed", () => {
    const checked = toDiscountInput({ ...blank, value: "15", limit: "100", endsAt: "2027-02-01T09:30" }, 1);
    if (!checked.ok) throw new Error("refused");
    const saved = { ...checked.input, id: "1", status: "active", usedCount: 0, salesCents: 0, createdAt: "" } as const;
    expect(toDiscountDraft(saved)).toEqual({ ...blank, value: "15", limit: "100", endsAt: "2027-02-01T09:30" });
  });

  it("names the fields it cannot read", () => {
    const checked = toDiscountInput({ ...blank, value: "dix", minimum: "x", limit: "1,5", startsAt: "" }, 0);
    expect(checked.ok ? [] : Object.keys(checked.fields)).toEqual(["value", "minSubtotalCents", "usageLimit", "startsAt"]);
  });

  it("makes codes the API accepts", () => expect(randomCode()).toMatch(/^[A-Z0-9]{10}$/));
});

describe("settings", () => {
  const typed = { contactEmail: "a@example.test", shipping: "4,90", freeFrom: "", minDays: "7", maxDays: "15", announcements: ["Bonjour"] };
  it("reads amounts and days", () => expect(toSettingsInput(typed, 3)).toMatchObject({ ok: true, input: { shippingCents: 490, freeShippingFromCents: null, deliveryMaxDays: 15, version: 3 } }));
  it("refuses an empty fee instead of taking it for free", () => expect(toSettingsInput({ ...typed, shipping: "" }, 3).ok).toBe(false));
});

describe("permissions", () => {
  it("refunding never goes without orders", () => {
    expect(togglePermission(["products"], "refunds", true)).toEqual(["products", "orders", "refunds"]);
    expect(togglePermission(["orders", "refunds", "products"], "orders", false)).toEqual(["products"]);
  });
  it("the team is for owners, whatever the permissions", () => {
    const all = PERMISSIONS.map(({ id }) => id);
    expect(can({ owner: false, permissions: all }, "owner")).toBe(false);
    expect(can({ owner: false, permissions: ["orders"] }, "products")).toBe(false);
    expect(can({ owner: true, permissions: [] }, "products")).toBe(true);
  });
});

describe("imports", () => {
  const report = { created: 2, updated: 1, unchanged: 4, changes: [], ignoredColumns: [] };
  it("sums up", () => expect([importSummary(report), importSummary(report, true), importSummary({ ...report, created: 0, updated: 0 })]).toEqual([
    "2 créés, 1 modifié, 4 inchangés", "Import terminé : 2 créés, 1 modifié", "Ce fichier ne change rien."]));
  it("sorts the lines to correct", () => expect(lineProblems(new ApiError(422, "invalid", "", { "10": "b", "9": "a", handle: "c" })).map(({ line }) => line)).toEqual([9, 10]));
  it("tells a refusal without a line", () => expect(importFailure(new ApiError(422, "invalid", "générique", { handle: "précis" }))?.message).toBe("précis"));
});
