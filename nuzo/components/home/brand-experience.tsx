import Image from "next/image";
import leafShadow from "@/assets/images/leaf-shadow.webp";
import { ArchMark } from "../brand/logo";
import { routes } from "@/lib/routes";
import { ButtonLink } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";

export function BrandExperience() {
  return (
    <section aria-labelledby="experience" className="mx-auto max-w-7xl px-5 pb-14 lg:px-10 lg:pb-20">
      <div className="grid overflow-hidden rounded-[28px] bg-shell lg:grid-cols-[1.15fr_1fr]">
        <div
          aria-hidden="true"
          className="relative aspect-[515/260] overflow-hidden bg-gradient-to-br from-blush via-shell to-petal/60 lg:aspect-auto lg:min-h-[19rem]"
        >
          {/* Leaf shadow from the brand card, as if a window stood just beside the vanity. */}
          <Image
            src={leafShadow}
            alt=""
            placeholder="blur"
            sizes="(min-width: 1024px) 420px, 60vw"
            className="absolute -top-6 -left-4 h-[125%] w-auto -scale-x-100 opacity-90 mix-blend-multiply [mask-image:radial-gradient(closest-side,#000_45%,transparent)]"
          />
          <Image
            src={leafShadow}
            alt=""
            sizes="(min-width: 1024px) 300px, 40vw"
            className="absolute right-[8%] -bottom-10 h-[80%] w-auto rotate-12 opacity-50 mix-blend-multiply [mask-image:radial-gradient(closest-side,#000_35%,transparent)]"
          />
          <ArchMark className="absolute top-1/2 left-1/2 h-28 w-auto -translate-x-1/2 -translate-y-1/2 text-mauve/45 lg:h-36" />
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
