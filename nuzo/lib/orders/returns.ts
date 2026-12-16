/** Days after delivery during which a customer can ask for a return (see /retours). */
export const RETURN_WINDOW_DAYS = 14;

export const RETURN_REASONS = [
  "Le produit ne me convient pas",
  "Produit abîmé ou défectueux",
  "Erreur de produit ou de coloris",
  "Produit différent de la description",
  "Autre raison",
] as const;

export type ReturnReason = (typeof RETURN_REASONS)[number];

export function returnReasonFrom(value: unknown): ReturnReason | null {
  return RETURN_REASONS.find((reason) => reason === value) ?? null;
}
