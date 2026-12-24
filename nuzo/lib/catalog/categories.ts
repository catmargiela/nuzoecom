import catAccessoires from "@/assets/images/cat-accessoires.webp";
import catMiroirs from "@/assets/images/cat-miroirs-halo.webp";
import catNouveautes from "@/assets/images/cat-nouveautes.webp";
import catRangements from "@/assets/images/essentiel-rose-1.webp";
import hero from "@/assets/images/hero.webp";
import type { Category, Collection } from "./types";

export const CATEGORIES: readonly Category[] = [
  {
    slug: "rangements",
    name: "Rangements",
    description:
      "Organisateurs et tiroirs pensés pour donner à chaque produit sa juste place.",
    image: catRangements,
  },
  {
    slug: "miroirs",
    name: "Miroirs",
    description: "Des miroirs lumineux pour sublimer chaque détail de votre routine.",
    image: catMiroirs,
  },
  {
    slug: "accessoires",
    name: "Accessoires",
    description: "Les petites pièces qui parachèvent une coiffeuse harmonieuse.",
    image: catAccessoires,
  },
];

export const COLLECTIONS: readonly Collection[] = [
  {
    slug: "nouveautes",
    name: "Nouveautés",
    description: "Les dernières créations NUZO, fraîchement arrivées.",
    image: catNouveautes,
  },
  {
    slug: "essentiels",
    name: "Nos essentiels",
    description:
      "Les pièces incontournables pour composer un espace beauté ordonné et raffiné.",
    image: hero,
  },
];
