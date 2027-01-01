import assert from "node:assert/strict";
import { test } from "node:test";
import { safeRedirectPath, withReturn } from "./safe-redirect";

test("keeps a page of the shop", () => {
  for (const path of ["/commande", "/compte/commandes/1?a=b#c", "/boutique?q=a%2F%2Fb"]) assert.equal(safeRedirectPath(path, "/compte"), path);
});

test("never leads to another site", () => {
  const hostile = [
    "//evil.example", "/\\evil.example", "/\t/evil.example", "https://evil.example", "javascript:alert(1)", "evil.example", "", null, ["/commande"],
    "/..//evil.example", "/.//evil.example", "/%2e%2e//evil.example", "/a/..//evil.example",
  ];
  for (const value of hostile) assert.equal(safeRedirectPath(value, "/compte"), "/compte", String(value));
});

test("adds the destination to a link, except the default one", () => {
  assert.equal(withReturn("/inscription", "/compte"), "/inscription");
  assert.equal(withReturn("/inscription", "/commande?a=1"), "/inscription?callbackUrl=%2Fcommande%3Fa%3D1");
  assert.equal(withReturn("/compte/informations?bienvenue=1", "/commande"), "/compte/informations?bienvenue=1&callbackUrl=%2Fcommande");
});
