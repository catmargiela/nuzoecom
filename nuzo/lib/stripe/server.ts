import "server-only";
import Stripe from "stripe";

export interface StripeSetup {
  readonly stripe: Stripe;
  /** Public origin of the site, used to build Stripe's return URLs. */
  readonly siteUrl: URL;
}

const SECRET_KEY_PATTERN = /^(sk|rk)_(test|live)_[A-Za-z0-9]+$/;

function parseSiteUrl(value: string | undefined): URL | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
}

let setup: StripeSetup | null = null;

/**
 * Lazily builds the Stripe client from the environment. Returns null when the
 * variables are missing or malformed, so the shop keeps working without
 * payment instead of crashing at build time.
 */
export function getStripeSetup(): StripeSetup | null {
  if (setup) return setup;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const siteUrl = parseSiteUrl(process.env.SITE_URL);
  if (!secretKey || !SECRET_KEY_PATTERN.test(secretKey) || !siteUrl) return null;
  // Real payments must send customers back to the public HTTPS site, never to a dev address.
  const isLive = secretKey.includes("_live_");
  if (isLive && (siteUrl.protocol !== "https:" || siteUrl.hostname === "localhost")) return null;
  setup = {
    // Pinned to the version the SDK was typed against, so responses match the types.
    stripe: new Stripe(secretKey, { apiVersion: Stripe.API_VERSION }),
    siteUrl,
  };
  return setup;
}
