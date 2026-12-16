/** Delivery countries, to confirm with the carrier. Shared by the form and Stripe. */
export const SHIPPING_COUNTRIES = [
  { code: "FR", name: "France" },
  { code: "BE", name: "Belgique" },
  { code: "LU", name: "Luxembourg" },
  { code: "MC", name: "Monaco" },
] as const;

export type ShippingCountry = (typeof SHIPPING_COUNTRIES)[number]["code"];

export interface ShippingAddress {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly line1: string;
  readonly line2: string;
  readonly postalCode: string;
  readonly city: string;
  readonly country: ShippingCountry;
}

export type AddressField = keyof ShippingAddress;
export type AddressErrors = Partial<Record<AddressField, string>>;

export type AddressResult =
  | { readonly ok: true; readonly address: ShippingAddress }
  | { readonly ok: false; readonly errors: AddressErrors };

const POSTAL_CODES: Readonly<Record<ShippingCountry, RegExp>> = {
  FR: /^\d{5}$/,
  BE: /^\d{4}$/,
  LU: /^(L-?)?\d{4}$/i,
  MC: /^980\d{2}$/,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Digits with optional "+", spaces, dots, dashes and brackets, 8 to 15 digits in all. */
const PHONE_PATTERN = /^\+?[\d\s.()-]{8,20}$/;
const MAX_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
/** Control and invisible format characters (zero-width, bidi overrides) have no place on a label. */
const INVISIBLE_CHARACTERS = /\p{C}/u;

function text(raw: Record<string, unknown>, field: AddressField): string {
  const value = raw[field];
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function isShippingCountry(value: string): value is ShippingCountry {
  return SHIPPING_COUNTRIES.some((country) => country.code === value);
}

function digitCount(value: string): number {
  return value.replace(/\D/g, "").length;
}

function check(address: Omit<ShippingAddress, "country"> & { country: string }): AddressErrors {
  const errors: Record<string, string> = {};
  const required: readonly AddressField[] = ["email", "firstName", "lastName", "phone", "line1", "postalCode", "city"];
  for (const field of required) {
    if (!address[field]) errors[field] = "Ce champ est obligatoire.";
  }
  for (const [field, value] of Object.entries(address)) {
    if (value.length > (field === "email" ? MAX_EMAIL_LENGTH : MAX_LENGTH)) errors[field] = "Ce champ est trop long.";
    else if (INVISIBLE_CHARACTERS.test(value)) errors[field] = "Ce champ contient des caractères non autorisés.";
  }
  if (address.email && !EMAIL_PATTERN.test(address.email)) errors.email = "Adresse e-mail invalide.";
  const phoneDigits = digitCount(address.phone);
  if (address.phone && (!PHONE_PATTERN.test(address.phone) || phoneDigits < 8 || phoneDigits > 15)) {
    errors.phone = "Numéro de téléphone invalide.";
  }
  if (!isShippingCountry(address.country)) {
    errors.country = "Nous ne livrons pas encore dans ce pays.";
  } else if (address.postalCode && !POSTAL_CODES[address.country].test(address.postalCode)) {
    errors.postalCode = "Code postal invalide pour ce pays.";
  }
  return errors;
}

/**
 * Validates an address coming from the form or from an untrusted request.
 * Runs in the browser for instant feedback and again on the server before Stripe.
 */
export function parseShippingAddress(input: unknown): AddressResult {
  const raw = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const candidate = {
    email: text(raw, "email").toLowerCase(),
    firstName: text(raw, "firstName"),
    lastName: text(raw, "lastName"),
    phone: text(raw, "phone"),
    line1: text(raw, "line1"),
    line2: text(raw, "line2"),
    postalCode: text(raw, "postalCode").toUpperCase(),
    city: text(raw, "city"),
    country: text(raw, "country"),
  };
  const errors = check(candidate);
  if (Object.keys(errors).length > 0 || !isShippingCountry(candidate.country)) return { ok: false, errors };
  return { ok: true, address: { ...candidate, country: candidate.country } };
}
