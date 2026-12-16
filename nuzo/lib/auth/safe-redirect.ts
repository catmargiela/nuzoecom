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
  return `${url.pathname}${url.search}${url.hash}`;
}
