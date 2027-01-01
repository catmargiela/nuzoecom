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
import museBeige1 from "@/assets/images/muse-beige-1.webp";
import museBlanc1 from "@/assets/images/muse-blanc-1.webp";
import museColoris from "@/assets/images/muse-coloris.webp";
import museDetails from "@/assets/images/muse-details.webp";
import museGris1 from "@/assets/images/muse-gris-1.webp";
import museNoir1 from "@/assets/images/muse-noir-1.webp";
import museRose1 from "@/assets/images/muse-rose-1.webp";
import museRose2 from "@/assets/images/muse-rose-2.webp";
import studioIvoire1 from "@/assets/images/studio-ivoire-1.webp";
import studioIvoire2 from "@/assets/images/studio-ivoire-2.webp";
import studioLeopard1 from "@/assets/images/studio-leopard-1.webp";
import studioPeluche1 from "@/assets/images/studio-peluche-1.webp";
import studioPeluche2 from "@/assets/images/studio-peluche-2.webp";
import studioRose1 from "@/assets/images/studio-rose-1.webp";
import studioTrio from "@/assets/images/studio-trio.webp";
import type { CodeProduct } from "./code-types";

// Product copy is placeholder text written from the mockup: to be validated by the brand.
// Only shown when the database cannot be reached (see fallback.ts): products are edited in the back office.
export const CODE_PRODUCTS: readonly CodeProduct[] = [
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
    image: museRose2,
    gallery: [museRose1, museRose2, museDetails, museColoris],
    colorGalleries: {
      rose: [museRose1, museRose2, museDetails, museColoris],
      beige: [museBeige1, museDetails, museColoris],
      blanc: [museBlanc1, museDetails, museColoris],
      gris: [museGris1, museDetails, museColoris],
      noir: [museNoir1, museDetails, museColoris],
    },
    tagline: "Le pot à pinceaux cannelé qui range et nettoie.",
    description:
      "Vos pinceaux s’y tiennent bien droits, prêts à servir. Retournez-le : son socle amovible devient un bol de nettoyage, avec une surface texturée qui libère le maquillage des poils. Six trous d’évacuation au fond laissent l’eau s’écouler pour un séchage rapide.",
    highlights: [
      "2-en-1 : rangement et nettoyage des pinceaux",
      "Socle amovible à surface texturée",
      "6 trous d’évacuation, séchage rapide",
      "Ø 9 cm, hauteur 11,4 cm",
    ],
    colors: ["rose", "beige", "blanc", "gris", "noir"],
  },
];
