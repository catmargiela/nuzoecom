/*
 * Shape of what browsers store and send back: product addresses and choices. Whether they
 * still exist is decided against the catalog, when they are shown or paid.
 */

const SLUG_PATTERN = /^[a-z0-9-]{1,100}$/;

/** Value codes joined by "~", or a variant's id. */
export const CHOICE_PATTERN = /^[A-Za-z0-9_~-]{1,200}$/;

export const isSlug = (value: unknown): value is string => typeof value === "string" && SLUG_PATTERN.test(value);
export const isChoiceId = (value: unknown): value is string => typeof value === "string" && CHOICE_PATTERN.test(value);

/** The valid slugs of an untrusted list, without duplicates, in order. */
export function parseSlugs(raw: unknown, max: number): readonly string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter(isSlug))].slice(0, max) : [];
}
