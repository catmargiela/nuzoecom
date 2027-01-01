/** Order lines keep the name as paid, "Le Muse — Rose poudré": the product, then the choice. */
const SEPARATOR = " — ";

export const itemName = (product: string, choice: string): string => (choice ? `${product}${SEPARATOR}${choice}` : product);

export function splitItemName(stored: string): { readonly product: string; readonly choice: string } {
  const at = stored.lastIndexOf(SEPARATOR);
  return at === -1 ? { product: stored, choice: "" } : { product: stored.slice(0, at), choice: stored.slice(at + SEPARATOR.length) };
}
