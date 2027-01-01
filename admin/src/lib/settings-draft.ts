import type { Checked } from "./discount-draft";
import { centsToInput, parseCents, parseCount } from "./format";
import type { ShopSettings, ShopSettingsInput } from "./types";

/** The form as typed: amounts and days stay text until saving. */
export interface SettingsDraft {
  readonly contactEmail: string;
  readonly shipping: string;
  readonly freeFrom: string;
  readonly minDays: string;
  readonly maxDays: string;
  readonly announcements: readonly string[];
}

export const toSettingsDraft = (settings: ShopSettings): SettingsDraft => ({
  contactEmail: settings.contactEmail,
  shipping: centsToInput(settings.shippingCents),
  freeFrom: centsToInput(settings.freeShippingFromCents),
  minDays: String(settings.deliveryMinDays),
  maxDays: String(settings.deliveryMaxDays),
  announcements: settings.announcements,
});

/** What the API expects, or the fields it could not even be asked about. The API checks the rest. */
export function toSettingsInput(draft: SettingsDraft, version: number): Checked<ShopSettingsInput> {
  const shippingCents = parseCents(draft.shipping);
  const freeShippingFromCents = draft.freeFrom.trim() === "" ? null : (parseCents(draft.freeFrom) ?? undefined);
  const deliveryMinDays = parseCount(draft.minDays);
  const deliveryMaxDays = parseCount(draft.maxDays);
  if (shippingCents !== null && freeShippingFromCents !== undefined && deliveryMinDays !== null && deliveryMaxDays !== null) {
    const { contactEmail, announcements } = draft;
    return { ok: true, input: { contactEmail, shippingCents, freeShippingFromCents, deliveryMinDays, deliveryMaxDays, announcements, version } };
  }
  return {
    ok: false,
    fields: {
      ...(shippingCents === null && { shippingCents: "Saisissez un montant, 0 pour une livraison toujours offerte." }),
      ...(freeShippingFromCents === undefined && { freeShippingFromCents: "Saisissez un montant, ou laissez vide." }),
      ...(deliveryMinDays === null && { deliveryMinDays: "Saisissez un nombre de jours." }),
      ...(deliveryMaxDays === null && { deliveryMaxDays: "Saisissez un nombre de jours." }),
    },
  };
}
