/** Countries offered for the phone number's dialling code, France first (the default). */
export const DIAL_CODES = [
  { code: "FR", name: "France", dial: "+33" },
  { code: "BE", name: "Belgique", dial: "+32" },
  { code: "LU", name: "Luxembourg", dial: "+352" },
  { code: "MC", name: "Monaco", dial: "+377" },
  { code: "CH", name: "Suisse", dial: "+41" },
  { code: "DE", name: "Allemagne", dial: "+49" },
  { code: "ES", name: "Espagne", dial: "+34" },
  { code: "IT", name: "Italie", dial: "+39" },
  { code: "PT", name: "Portugal", dial: "+351" },
  { code: "NL", name: "Pays-Bas", dial: "+31" },
  { code: "GB", name: "Royaume-Uni", dial: "+44" },
] as const;

export type DialCountry = (typeof DIAL_CODES)[number]["code"];

export const DEFAULT_DIAL_COUNTRY: DialCountry = "FR";

function dialOf(country: DialCountry): string {
  return DIAL_CODES.find((entry) => entry.code === country)?.dial ?? "+33";
}

/** Flag emoji of a two-letter country code (regional indicator letters). */
export function flagOf(country: DialCountry): string {
  return String.fromCodePoint(...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

export function dialCodeOf(country: DialCountry): string {
  return dialOf(country);
}

export function isDialCountry(value: string): value is DialCountry {
  return DIAL_CODES.some((entry) => entry.code === value);
}

/**
 * International number from the chosen country and what was typed: "07 84 93 12 44"
 * in France gives "+33 7 84 93 12 44". The national leading 0 is dropped, except in
 * Italy where it belongs to the number. A number typed with its own "+" is kept as is.
 */
export function composePhone(country: DialCountry, local: string): string {
  const typed = local.trim();
  if (!typed || typed.startsWith("+")) return typed;
  const national = country === "IT" ? typed : typed.replace(/^0\s*/, "");
  return `${dialOf(country)} ${national}`;
}

/** Splits a stored number back into country and local part, to prefill the form. */
export function splitPhone(value: string | undefined): { country: DialCountry; local: string } {
  const phone = (value ?? "").trim();
  if (!phone.startsWith("+")) return { country: DEFAULT_DIAL_COUNTRY, local: phone };
  // Longest code first, so "+352" is not read as "+35…".
  const match = [...DIAL_CODES]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((entry) => phone.startsWith(entry.dial));
  return match
    ? { country: match.code, local: phone.slice(match.dial.length).trim() }
    : { country: DEFAULT_DIAL_COUNTRY, local: phone };
}
