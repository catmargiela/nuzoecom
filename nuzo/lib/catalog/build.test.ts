import assert from "node:assert/strict";
import { test } from "node:test";
import { addLine, EMPTY_CART, parseCartLines, summarizeCart } from "../cart/cart-lines";
import { firstChoice, lookupIn, priceOf } from "./availability";
import { buildCatalog, type CatalogRows } from "./build";

const createdAt = new Date(0);
const product = (id: string, options: CatalogRows["products"][number]["options"], status = "active") => ({
  id, handle: `p-${id}`, title: id, tagline: "", description: "", highlights: [], status, seoTitle: "", seoDescription: "", options, createdAt,
});
const variant = (id: string, productId: string, optionValues: string[], rest: Partial<CatalogRows["variants"][number]> = {}) => ({
  id, productId, position: 0, optionValues, priceCents: 1000, compareAtCents: null, trackInventory: true, allowBackorder: false, stock: 9, ...rest,
});
const photo = (url: string, optionValue: string) => ({ id: url, productId: "pot", position: 0, url, optionValue });
const collection = (handle: string, published = true) => ({ id: handle, handle, title: handle, description: "", published, createdAt });
const value = (name: string, code: string, hex = "") => ({ name, code, hex });

const COLOUR = { name: "Couleur", values: [value("Rose", "rose", "#B37770"), value("Noir", "noir", "#2A2A2A"), value("Blanc", "blanc", "#FFFFFF")] };
const ROWS: CatalogRows = {
  products: [product("pot", [COLOUR]), product("boite", []), product("brouillon", [], "draft")],
  variants: [
    variant("v1", "pot", ["Rose"], { stock: 0 }),
    variant("v2", "pot", ["Noir"], { stock: 3, priceCents: 1200 }),
    variant("v3", "pot", ["Blanc"], { stock: -2, allowBackorder: true }),
    variant("v4", "boite", [], { trackInventory: false, stock: 0 }),
    variant("v5", "brouillon", []),
  ],
  media: [photo("/media/shared", ""), photo("/media/rose", "Rose"), photo("/media/noir", "Noir")],
  collections: [collection("ete"), collection("nouveautes"), collection("cachee", false), collection("miroirs")],
  memberships: [
    { collectionId: "nouveautes", productId: "brouillon", position: 0 },
    { collectionId: "nouveautes", productId: "pot", position: 1 },
  ],
};
const catalog = buildCatalog(ROWS);
const [pot] = catalog.products;

test("stock and price belong to each choice, and the exact stock stays private", () => {
  assert.ok(pot);
  assert.deepEqual(pot.choices.map(({ id, available, left, priceCents }) => [id, available, left, priceCents]), [
    ["rose", false, null, 1000],
    ["noir", true, 3, 1200],
    ["blanc", true, null, 1000],
  ]);
  assert.equal(firstChoice(pot).id, "noir");
  assert.equal(priceOf(pot).varies, true);
});

test("a choice shows its own photos, then the shared ones", () => {
  assert.deepEqual(pot?.choices.map((choice) => choice.images), [["/media/rose", "/media/shared"], ["/media/noir", "/media/shared"], ["/media/shared"]]);
});

test("drafts are kept apart and unpublished collections are left out", () => {
  assert.deepEqual(catalog.products.map((item) => item.slug), ["p-pot", "p-boite"]);
  assert.deepEqual(catalog.offSale.map((item) => item.slug), ["p-brouillon"]);
  assert.deepEqual(catalog.collections.map((item) => [item.slug, item.isCategory, item.productSlugs]), [
    ["miroirs", true, []],
    ["nouveautes", false, ["p-pot"]],
    ["ete", false, []],
  ]);
  assert.equal(pot?.isNew, true);
});

test("choices that share a code fall back to their variant", () => {
  const twins = { name: "Couleur", values: [value("Été", "ete"), value("Ete", "ete")] };
  const built = buildCatalog({ ...ROWS, products: [product("pot", [twins])], variants: [variant("v1", "pot", ["Été"]), variant("v2", "pot", ["Ete"])] });
  assert.deepEqual(built.products[0]?.choices.map((choice) => choice.id), ["v1", "v2"]);
});

test("a product without options can be bought, and what has left the shop drops out of the cart", () => {
  const stored = [
    { slug: "p-pot", colorId: "noir", quantity: 2 },
    { slug: "p-pot", colorId: "vert", quantity: 1 },
    { slug: "p-brouillon", colorId: "v5", quantity: 1 },
    { slug: "<script>", colorId: "noir", quantity: 1 },
  ];
  const cart = summarizeCart(addLine(parseCartLines(stored), "p-boite", "v4", 1), lookupIn(catalog.products));
  assert.deepEqual(cart.items.map((item) => [item.slug, item.choice.name, item.lineTotalCents]), [["p-pot", "Noir", 2400], ["p-boite", "", 1000]]);
  assert.equal(cart.subtotalCents, 3400);
  assert.equal(parseCartLines("x"), EMPTY_CART);
});
