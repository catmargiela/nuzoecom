export const REVIEW_BODY_MIN = 10;
export const REVIEW_BODY_MAX = 1000;

export interface ReviewInput {
  readonly rating: number;
  readonly body: string;
}

export type ParsedReview = { readonly ok: true; readonly review: ReviewInput } | { readonly ok: false; readonly error: string };

// Control characters other than line breaks, and bidirectional overrides that could
// make a text display differently from what it says: never meant to be shown.
const CONTROL_CHARACTERS = /[\u0000-\u0009\u000B-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const MAX_FIRST_NAME = 30;

/** Checks a submitted review: a whole rating from 1 to 5 and a text of reasonable length. */
export function parseReview(rawRating: unknown, rawBody: unknown): ParsedReview {
  const rating = typeof rawRating === "string" && /^[1-5]$/.test(rawRating) ? Number(rawRating) : null;
  if (rating === null) return { ok: false, error: "Choisissez une note de 1 à 5 étoiles." };
  const body = typeof rawBody === "string" ? rawBody.replace(CONTROL_CHARACTERS, "").trim() : "";
  if (body.length < REVIEW_BODY_MIN) return { ok: false, error: `Écrivez au moins ${REVIEW_BODY_MIN} caractères.` };
  if (body.length > REVIEW_BODY_MAX) return { ok: false, error: `Votre avis dépasse ${REVIEW_BODY_MAX} caractères.` };
  return { ok: true, review: { rating, body } };
}

/** Public signature of a review: first name and initial of the last name ("Camille D."). */
export function authorNameFrom(fullName: string | null | undefined): string {
  const [rawFirst, ...rest] = (fullName ?? "").replace(CONTROL_CHARACTERS, "").trim().split(/\s+/).filter(Boolean);
  if (!rawFirst) return "Cliente NUZO";
  const first = rawFirst.slice(0, MAX_FIRST_NAME);
  const initial = rest.at(-1)?.charAt(0).toUpperCase();
  return initial ? `${first} ${initial}.` : first;
}
