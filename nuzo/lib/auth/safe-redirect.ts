import { routes } from "../routes";

/** Query parameter and hidden field holding the page to come back to; the name is Auth.js's. */
export const RETURN_PARAM = "callbackUrl";

const PLACEHOLDER_ORIGIN = "http://placeholder.invalid";
/** Control characters and backslashes: browsers strip or rewrite them, which can turn "/\t/x" into "//x". */
const UNSAFE_CHARACTERS = /[\u0000-\u001f\u007f\\]/;

/**
 * Keeps a post-login destination on this site. The value is parsed like a
 * browser would: anything that resolves to another origin falls back.
 */
export function safeRedirectPath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || value.length > 200) return fallback;
  if (!value.startsWith("/") || UNSAFE_CHARACTERS.test(value)) return fallback;
  if (!URL.canParse(value, PLACEHOLDER_ORIGIN)) return fallback;
  const url = new URL(value, PLACEHOLDER_ORIGIN);
  if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;
  // "/..//x" stays on this origin but leaves "//x", which the next reader takes for a site.
  if (url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Carries the page to come back to along a sign-in or sign-up link; the account is where they lead by default. */
export function withReturn(path: string, destination: string): string {
  if (destination === routes.account) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams({ [RETURN_PARAM]: destination })}`;
}
