import type { Collection } from "./types";

/** Collection behind the "Nouveauté" badge and the menu entry of the same name. */
export const NEW_ARRIVALS = "nouveautes";

/** Collections shown as product families (/boutique/…), in menu order. */
const CATEGORY_ORDER: readonly string[] = ["rangements", "miroirs", "accessoires"];
/** Selections that come first in the menu; the ones created since follow by date. */
const SELECTION_ORDER: readonly string[] = [NEW_ARRIVALS, "essentiels"];

const MENU_ORDER: readonly string[] = [...CATEGORY_ORDER, ...SELECTION_ORDER];

export const isCategory = (slug: string): boolean => CATEGORY_ORDER.includes(slug);

/** Menu order; collections it does not know keep their relative order, at the end. */
export function inMenuOrder<T>(items: readonly T[], slugOf: (item: T) => string): readonly T[] {
  const rank = (item: T): number => {
    const index = MENU_ORDER.indexOf(slugOf(item));
    return index === -1 ? MENU_ORDER.length : index;
  };
  return items.toSorted((a, b) => rank(a) - rank(b));
}

/** Names and texts of the collections when the database cannot be reached. */
export const CODE_COLLECTIONS: readonly Omit<Collection, "productSlugs" | "isCategory">[] = [
  { slug: "rangements", name: "Rangements", description: "Organisateurs et tiroirs pensés pour donner à chaque produit sa juste place." },
  { slug: "miroirs", name: "Miroirs", description: "Des miroirs lumineux pour sublimer chaque détail de votre routine." },
  { slug: "accessoires", name: "Accessoires", description: "Les petites pièces qui parachèvent une coiffeuse harmonieuse." },
  { slug: "nouveautes", name: "Nouveautés", description: "Les dernières créations NUZO, fraîchement arrivées." },
  { slug: "essentiels", name: "Nos essentiels", description: "Les pièces incontournables pour composer un espace beauté ordonné et raffiné." },
];
