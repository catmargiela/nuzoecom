import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { getMailer } from "./transport";

const realFetch = globalThis.fetch;
const { RESEND_API_KEY, EMAIL_FROM } = process.env;

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const [name, value] of Object.entries({ RESEND_API_KEY, EMAIL_FROM })) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("computes the same idempotency key as the Go backend", async () => {
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = "commandes@example.test";
  let key: string | null = null;
  globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
    key = new Headers(init?.headers).get("Idempotency-Key");
    return Response.json({ id: "1" });
  };
  await getMailer()?.send({ id: "a", to: "camille@example.test", replyTo: "boutique@example.test", subject: "Commande n° 12", body: "Bonjour Zoé,\nÀ bientôt" });
  // The value of backend/internal/mail/resend_test.go.
  assert.equal(key, "b9c52188dbaca1d8f892643cd3bf48ad36eaabfb06c26a80c9f357913cf89b37");
});
