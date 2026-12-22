import Image from "next/image";
import vanityImage from "@/assets/images/studio-peluche-1.webp";
import { routes } from "@/lib/routes";
import { ButtonLink } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";

export function BrandExperience() {
  return (
    <section aria-labelledby="experience" className="mx-auto max-w-7xl px-5 lg:px-10">
      <div className="grid overflow-hidden rounded-[28px] bg-shell lg:grid-cols-[1.15fr_1fr]">
        <div className="relative aspect-[515/219] lg:aspect-auto lg:min-h-[19rem]">
          <Image
            src={vanityImage}
            alt="Trousse matelassée rose ouverte sur une coiffeuse, remplie de pinceaux et de soins"
            fill
            placeholder="blur"
            sizes="(min-width: 1280px) 680px, (min-width: 1024px) 55vw, 100vw"
            className="object-cover lg:[mask-image:linear-gradient(to_left,transparent,#000_22%)]"
          />
        </div>
        <div className="flex flex-col items-start justify-center px-7 py-10 sm:px-12 lg:px-14">
          <p className="eyebrow">L’expérience NUZO</p>
          <h2 id="experience" className="mt-4 font-display text-[2.4rem] leading-[1.05] italic sm:text-5xl">
            Une coiffeuse en ordre,
            <br />
            comme un rituel.
          </h2>
          <p className="mt-5 max-w-sm text-lg">
            Des pièces choisies avec soin pour que chaque produit trouve sa place, livrées chez vous avec un suivi à
            chaque étape.
          </p>
          <ButtonLink href={routes.about} variant="outline" className="mt-7">
            Découvrir notre univers
            <ArrowRightIcon />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
