import { centsToInput, formatCents, parseCents, parseCount, type Tone } from "./format";
import type { Discount, DiscountInput, DiscountKind, DiscountStatus } from "./types";

/** The form as typed: amounts and dates stay text until saving. */
export interface DiscountDraft {
  readonly code: string;
  readonly kind: DiscountKind;
  readonly value: string;
  readonly minimum: string;
  readonly limit: string;
  readonly oncePerCustomer: boolean;
  readonly enabled: boolean;
  readonly startsAt: string;
  readonly endsAt: string;
}

export const DISCOUNT_STATUS: Readonly<Record<DiscountStatus, { readonly label: string; readonly tone: Tone }>> = {
  active: { label: "Active", tone: "success" },
  scheduled: { label: "Programmée", tone: "attention" },
  expired: { label: "Expirée", tone: "neutral" },
  used_up: { label: "Épuisée", tone: "neutral" },
  disabled: { label: "Désactivée", tone: "neutral" },
};

const two = (value: number): string => String(value).padStart(2, "0");

/** ISO instant → what a datetime-local input shows, in the browser's own time zone. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Back to an instant; null when it is not a date. */
export function fromLocalInput(text: string): string | null {
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const blankDiscount = (now: Date): DiscountDraft => ({
  code: "", kind: "percentage", value: "", minimum: "", limit: "", oncePerCustomer: false, enabled: true, startsAt: toLocalInput(now.toISOString()), endsAt: "",
});

export const toDiscountDraft = (discount: Discount): DiscountDraft => ({
  code: discount.code,
  kind: discount.kind,
  value: discount.kind === "fixed_amount" ? centsToInput(discount.value) : discount.kind === "percentage" ? String(discount.value) : "",
  minimum: centsToInput(discount.minSubtotalCents),
  limit: discount.usageLimit === null ? "" : String(discount.usageLimit),
  oncePerCustomer: discount.oncePerCustomer,
  enabled: discount.enabled,
  startsAt: toLocalInput(discount.startsAt),
  endsAt: discount.endsAt ? toLocalInput(discount.endsAt) : "",
});

export type Checked<T> = { readonly ok: true; readonly input: T } | { readonly ok: false; readonly fields: Readonly<Record<string, string>> };

/** An optional field: empty is null, anything unreadable is an error. */
function optional(text: string, parse: (text: string) => number | null): number | null | undefined {
  return text.trim() === "" ? null : (parse(text) ?? undefined);
}

/** What the API expects, or the fields it could not even be asked about. The API checks the rest. */
export function toDiscountInput(draft: DiscountDraft, version: number): Checked<DiscountInput> {
  const value = draft.kind === "free_shipping" ? 0 : draft.kind === "percentage" ? parseCount(draft.value) : parseCents(draft.value);
  const minSubtotalCents = optional(draft.minimum, parseCents);
  const usageLimit = optional(draft.limit, parseCount);
  const startsAt = fromLocalInput(draft.startsAt);
  const endsAt = draft.endsAt === "" ? null : fromLocalInput(draft.endsAt);
  if (value !== null && minSubtotalCents !== undefined && usageLimit !== undefined && startsAt !== null) {
    const { kind, oncePerCustomer, enabled } = draft;
    return { ok: true, input: { code: draft.code.trim().toUpperCase(), kind, value, minSubtotalCents, usageLimit, oncePerCustomer, enabled, startsAt, endsAt, version } };
  }
  return {
    ok: false,
    fields: {
      ...(value === null && { value: draft.kind === "percentage" ? "Saisissez un pourcentage entier de 1 à 100." : "Saisissez un montant." }),
      ...(minSubtotalCents === undefined && { minSubtotalCents: "Saisissez un montant, ou laissez vide." }),
      ...(usageLimit === undefined && { usageLimit: "Saisissez un nombre entier, ou laissez vide." }),
      ...(startsAt === null && { startsAt: "Indiquez la date de début." }),
    },
  };
}

export const discountValue = ({ kind, value }: Pick<Discount, "kind" | "value">): string =>
  kind === "percentage" ? `${value} % sur la commande` : kind === "fixed_amount" ? `${formatCents(value)} sur la commande` : "Livraison offerte";

/** Without the letters and digits that look alike. */
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => CODE_LETTERS.charAt(byte % CODE_LETTERS.length)).join("");
}
