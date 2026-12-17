import catAccessoires from "@/assets/images/cat-accessoires.webp";
import essentielIvoire1 from "@/assets/images/essentiel-ivoire-1.webp";
import essentielIvoire2 from "@/assets/images/essentiel-ivoire-2.webp";
import essentielRose1 from "@/assets/images/essentiel-rose-1.webp";
import essentielRose2 from "@/assets/images/essentiel-rose-2.webp";
import essentielSable1 from "@/assets/images/essentiel-sable-1.webp";
import essentielSable2 from "@/assets/images/essentiel-sable-2.webp";
import haloIvoire1 from "@/assets/images/halo-ivoire-1.webp";
import haloRose1 from "@/assets/images/halo-rose-1.webp";
import haloRose2 from "@/assets/images/halo-rose-2.webp";
import haloRose3 from "@/assets/images/halo-rose-3.webp";
import pMuse from "@/assets/images/p-muse.webp";
import studioIvoire1 from "@/assets/images/studio-ivoire-1.webp";
import studioIvoire2 from "@/assets/images/studio-ivoire-2.webp";
import studioLeopard1 from "@/assets/images/studio-leopard-1.webp";
import studioPeluche1 from "@/assets/images/studio-peluche-1.webp";
import studioPeluche2 from "@/assets/images/studio-peluche-2.webp";
import studioRose1 from "@/assets/images/studio-rose-1.webp";
import studioTrio from "@/assets/images/studio-trio.webp";
import type { Product } from "./types";

// Product copy is placeholder text written from the mockup: to be validated by the brand.
export const PRODUCTS: readonly Product[] = [
  {
    slug: "essentiel-360",
    name: "L’Essentiel 360°",
    priceCents: 2490,
    category: "rangements",
    collections: ["nouveautes", "essentiels"],
    isNew: true,
    image: essentielRose1,
    gallery: [essentielRose1, essentielRose2],
    colorGalleries: {
      rose: [essentielRose1, essentielRose2],
      sable: [essentielSable1, essentielSable2],
      ivoire: [essentielIvoire1, essentielIvoire2],
    },
    tagline: "L’organisateur rotatif qui donne une place à chaque essentiel.",
    description:
      "Pinceaux, parfums, rouges à lèvres et soins trouvent enfin leur place. Ses compartiments de hauteurs différentes et sa base pivotante gardent tout à portée de main, sans jamais sacrifier l’élégance de votre coiffeuse.",
    highlights: [
      "Rotation à 360° pour tout attraper d’un geste",
      "Compartiments de hauteurs variées",
      "Finition cannelée signature",
    ],
    colors: ["rose", "sable", "ivoire"],
  },
  {
    slug: "le-studio",
    name: "Le Studio",
    priceCents: 2990,
    category: "rangements",
    collections: ["essentiels"],
    isNew: false,
    image: studioIvoire1,
    gallery: [studioIvoire1, studioIvoire2, studioTrio],
    colorGalleries: {
      rose: [studioRose1, studioTrio],
      ivoire: [studioIvoire1, studioIvoire2, studioTrio],
      leopard: [studioLeopard1, studioTrio],
      peluche: [studioPeluche1, studioPeluche2],
    },
    tagline: "La trousse matelassée qui range sèche-cheveux et soins.",
    description:
      "Sèche-cheveux, embouts, brosses et soins y ont chacun leur compartiment. Douce et matelassée, elle s’ouvre en grand sur la coiffeuse et se glisse dans la valise le temps d’un voyage.",
    highlights: [
      "Compartiments intérieurs pour sèche-cheveux et embouts",
      "Tissu matelassé doux et léger",
      "Format 35 × 15 × 10 cm, idéal en voyage",
    ],
    colors: ["ivoire", "rose", "leopard", "peluche"],
  },
  {
    slug: "le-halo",
    name: "Le Halo",
    priceCents: 3990,
    category: "miroirs",
    collections: ["essentiels"],
    isNew: false,
    image: haloRose1,
    gallery: [haloRose1, haloRose2, haloRose3],
    colorGalleries: {
      rose: [haloRose1, haloRose2, haloRose3],
      ivoire: [haloIvoire1, haloRose2, haloRose3],
    },
    tagline: "Le miroir lumineux qui sublime chaque détail.",
    description:
      "Son cadre lumineux s’allume d’une simple pression et passe d’une lumière froide à une lumière neutre ou chaude, à l’intensité réglable. Un petit miroir grossissant ×10 révèle chaque détail, et son socle-plateau garde bijoux et rouges à lèvres à portée de main.",
    highlights: [
      "3 tons de lumière LED et intensité réglable",
      "Commande tactile",
      "Miroir grossissant ×10 inclus",
      "Socle de rangement intégré",
    ],
    colors: ["rose", "ivoire"],
  },
  {
    slug: "le-muse",
    name: "Le Muse",
    priceCents: 1490,
    category: "accessoires",
    collections: ["essentiels"],
    isNew: false,
    image: pMuse,
    gallery: [pMuse, catAccessoires],
    tagline: "Le pot à pinceaux cannelé, simple et précieux.",
    description:
      "Pinceaux, crayons et goupillons s’y tiennent bien droits, prêts à servir. Sa silhouette cannelée habille votre coiffeuse avec douceur.",
    highlights: [
      "Finition cannelée signature",
      "Accueille pinceaux et crayons",
      "S’accorde à toute la collection",
    ],
    colors: ["rose", "sable", "ivoire"],
  },
];
