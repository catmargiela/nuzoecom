import type { AddressSuggestion } from "@/lib/checkout/address-search";

/**
 * Copies postal code and city of a chosen suggestion into the form's (uncontrolled)
 * inputs, then moves focus to the apartment field, the next thing to fill.
 */
export function fillFromSuggestion(form: HTMLFormElement | null, suggestion: AddressSuggestion): void {
  const fields = form?.elements;
  const set = (name: string, value: string): void => {
    const input = fields?.namedItem(name);
    if (input instanceof HTMLInputElement) input.value = value;
  };
  set("postalCode", suggestion.postalCode);
  set("city", suggestion.city);
  const next = fields?.namedItem("line2");
  if (next instanceof HTMLInputElement) next.focus();
}
