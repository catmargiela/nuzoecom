import Image from "next/image";
import experience from "@/assets/images/experience.webp";
import { routes } from "@/lib/routes";
import { ButtonLink } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";

/**
 * Mood photo of the brand with its message: written on the bare wall at the right of the
 * photo on large screens, under the photo on smaller ones. The photo fades into the card there.
 */
export function BrandExperience() {
  return (
    <section aria-labelledby="experience" className="mx-auto max-w-7xl px-5 pb-14 lg:px-10 lg:pb-20">
      <div className="relative overflow-hidden rounded-[28px] bg-shell">
        <div className="relative aspect-square sm:aspect-[16/9] lg:aspect-[21/9]">
          <Image
            src={experience}
            alt="Coiffeuse en marbre devant une arche rose poudré, avec un miroir doré et un vase de fleurs séchées"
            fill
            placeholder="blur"
            // On phones the photo is cropped to its centre, so it is drawn wider than the screen.
            sizes="(min-width: 1280px) 1200px, (min-width: 640px) 130vw, 220vw"
            className="object-cover [mask-image:linear-gradient(to_bottom,#000_78%,transparent)] lg:[mask-image:linear-gradient(to_right,#000_52%,transparent_88%)]"
          />
        </div>
        <div className="flex flex-col items-center px-6 pt-4 pb-10 text-center sm:pb-12 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[35%] lg:justify-center lg:py-6 lg:pr-8 lg:pl-0">
          <p className="eyebrow text-ink">L’expérience NUZO</p>
          <h2
            id="experience"
            className="mt-4 font-display text-[2.6rem] leading-[1.02] italic sm:text-5xl lg:text-[2.3rem] xl:text-[3.1rem]"
          >
            L’art de prendre
            <br />
            soin de soi
          </h2>
          <span aria-hidden="true" className="mt-5 h-px w-14 bg-mauve" />
          <p className="mt-5 max-w-xs text-lg leading-relaxed text-balance lg:max-w-60 lg:text-base xl:max-w-xs xl:text-lg">
            Une coiffeuse en ordre, une lumière douce : ce moment n’appartient qu’à vous.
          </p>
          <ButtonLink href={routes.about} className="mt-7 lg:mt-6 lg:px-5 lg:py-3 xl:px-7 xl:py-3.5">
            Découvrir notre univers
            <ArrowRightIcon />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
