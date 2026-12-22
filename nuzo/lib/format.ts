const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

/** Formats a price stored in euro cents, e.g. 2490 → "24,90 €". */
export function formatPrice(cents: number): string {
  return euro.format(cents / 100);
}

/** French agreement: "0 produit", "1 produit", "4 produits". */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count >= 2 ? plural : singular}`;
}

const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

/** Formats a date for customers, e.g. "16 décembre 2026" (Paris time). */
export function formatDate(date: Date): string {
  return longDate.format(date);
}

const dateTime = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/** Formats a moment for the back office, e.g. "22 déc., 14:05" (Paris time). */
export function formatDateTime(date: Date): string {
  return dateTime.format(date);
}
