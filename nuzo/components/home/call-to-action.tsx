import Link from "next/link";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site";
import { ArchMark } from "../brand/logo";
import { ArrowRightIcon } from "../ui/icons";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-3 rounded-[3px] px-7 py-3.5 text-[1.05rem] tracking-wide transition-colors duration-300";

/** Closing call to action of the home page, on the brand's mauve, before the footer. */
export function CallToAction() {
  return (
    <section aria-labelledby="cta-title" className="bg-mauve text-ivory">
      <div className="mx-auto flex max-w-3xl flex-col items-center px-6 py-16 text-center lg:py-20">
        <ArchMark monogram="current" className="h-16 w-auto text-ivory/90" />
        <p className="mt-6 text-[0.8rem] tracking-[0.32em] text-ivory/80 uppercase">Rejoignez l’univers NUZO</p>
        <h2 id="cta-title" className="mt-4 font-display text-4xl italic sm:text-5xl">
          {SITE.tagline}
        </h2>
        <p className="mt-5 max-w-xl text-lg text-ivory/85">
          Créez votre espace en un clic avec Google et retrouvez vos coups de cœur au même
          endroit.
        </p>
        <div className="mt-9 flex w-full flex-col items-center justify-center gap-4 sm:w-auto sm:flex-row">
          <Link
            href={routes.signIn}
            className={`${BUTTON_BASE} w-full bg-ivory text-mauve-deep hover:bg-cream sm:w-auto`}
          >
            Créer mon espace
          </Link>
          <Link
            href={routes.shop}
            className={`${BUTTON_BASE} w-full border border-ivory/70 hover:bg-ivory/10 sm:w-auto`}
          >
            Découvrir la collection
            <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
