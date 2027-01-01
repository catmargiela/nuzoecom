import type { Metadata } from "next";
import Image from "next/image";
import vanityImage from "@/assets/images/halo-rose-1.webp";
import { BrandLockup } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon, MailIcon } from "@/components/ui/icons";
import { routes } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "À propos",
  description: `${SITE.name}, rangement & beauté. ${SITE.tagline}`,
};

// Brand copy is placeholder text to be validated by NUZO.
const PILLARS = [
  {
    numeral: "I",
    title: "L’élégance",
    text: "Des lignes douces, des teintes poudrées et des détails dorés, pour des pièces que l’on aime laisser à la vue.",
  },
  {
    numeral: "II",
    title: "La fonction",
    text: "Compartiments, rotation, lumière réglable : chaque pièce simplifie votre routine au quotidien.",
  },
  {
    numeral: "III",
    title: "Le soin",
    text: "De la sélection de chaque pièce au suivi de votre commande, chaque étape est pensée pour vous.",
  },
] as const;

export default async function AboutPage() {
  const { contactEmail } = await getShopSettings();
  return (
    <>
      <section className="bg-blush/60 px-5 py-20 text-center lg:py-28">
        <BrandLockup size="lg" />
        <p className="mt-10 font-display text-3xl italic sm:text-4xl">{SITE.tagline}</p>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-20 text-center lg:py-24">
        <p className="eyebrow">La maison NUZO</p>
        <h1 className="mt-4 font-display text-[2.6rem] leading-tight italic sm:text-5xl">
          Le beau commence par l’ordre.
        </h1>
        <p className="mt-6 text-lg leading-relaxed sm:text-xl">
          NUZO sélectionne des rangements beauté qui allient fonction et raffinement. Parce qu’une
          coiffeuse ordonnée rend chaque geste plus simple et chaque rituel plus doux, nous
          choisissons des pièces qui donnent à vos produits la place qu’ils méritent, et à votre
          espace l’élégance qui vous ressemble.
        </p>
      </section>

      <section aria-label="Nos valeurs" className="mx-auto max-w-6xl px-5 pb-20 lg:px-10">
        <ul className="grid gap-12 md:grid-cols-3 md:gap-8">
          {PILLARS.map((pillar) => (
            <li key={pillar.title} className="flex flex-col items-center text-center">
              <span className="flex h-20 w-16 items-end justify-center rounded-t-full border border-mauve/50 pb-3 font-display text-2xl text-mauve">
                {pillar.numeral}
              </span>
              <h2 className="mt-5 font-display text-3xl">{pillar.title}</h2>
              <p className="mt-3 max-w-xs text-ink-soft">{pillar.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-10">
        <div className="grid overflow-hidden rounded-[28px] bg-shell lg:grid-cols-2">
          <div className="relative aspect-[515/219] lg:aspect-auto lg:min-h-[22rem]">
            <Image
              src={vanityImage}
              alt="Miroir lumineux Le Halo sur une coiffeuse, avec bijoux et fleurs séchées"
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col items-start justify-center px-7 py-12 sm:px-12">
            <p className="eyebrow">L’univers NUZO</p>
            <h2 className="mt-4 font-display text-4xl leading-tight italic sm:text-5xl">
              Une place pour chaque chose.
            </h2>
            <p className="mt-5 max-w-md text-lg">
              Choisis pour leur douceur et leur utilité, nos rangements font de votre coiffeuse un coin à
              soi, ordonné et lumineux.
            </p>
            <ButtonLink href={routes.shop} className="mt-8">
              Découvrir la boutique
              <ArrowRightIcon />
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="border-t border-line/70 px-5 py-16 text-center">
        <p className="font-display text-3xl italic">Une question, une envie ?</p>
        <a
          href={`mailto:${contactEmail}`}
          className="mt-4 inline-flex items-center gap-2.5 text-lg text-mauve-deep underline-offset-4 hover:underline"
        >
          <MailIcon className="text-xl" />
          {contactEmail}
        </a>
      </section>
    </>
  );
}
