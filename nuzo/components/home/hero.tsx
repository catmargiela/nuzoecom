import Image from "next/image";
import heroImage from "@/assets/images/hero-scene.webp";
import { routes } from "@/lib/routes";
import { ButtonLink } from "../ui/button";
import { ArrowRightIcon } from "../ui/icons";
import { HeroVideo } from "./hero-video";

export function Hero() {
  return (
    <section className="hero-wall relative overflow-hidden">
      <div className="mx-auto grid max-w-7xl lg:min-h-[34rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="relative z-10 order-2 flex flex-col items-center px-6 pt-2 pb-14 text-center lg:order-1 lg:justify-center lg:py-20">
          <p className="eyebrow tracking-[0.42em] text-ink">Rangement beauté</p>
          <h1 className="mt-6 font-display text-[2.4rem] leading-[0.98] font-medium text-ink uppercase sm:text-[3.4rem] lg:text-[3.75rem] xl:text-[4.25rem]">
            <span className="block">L’ordre</span>
            <span className="block">sublime</span>
            <span className="block">votre beauté.</span>
          </h1>
          <p className="mt-6 max-w-[22rem] text-lg leading-relaxed sm:max-w-md sm:text-xl">
            Des rangements élégants et fonctionnels pour un espace beauté harmonieux.
          </p>
          <ButtonLink href={routes.shop} className="mt-9">
            Découvrir la collection
            <ArrowRightIcon />
          </ButtonLink>
        </div>
        <div className="relative order-1 aspect-[519/466] w-full lg:order-2 lg:aspect-auto">
          <Image
            src={heroImage}
            alt="L’Essentiel 360°, organisateur rotatif rose poudré garni de pinceaux et de flacons, posé sur un piédestal"
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1280px) 700px, (min-width: 1024px) 55vw, 100vw"
            className="fade-edge object-cover"
          />
          <HeroVideo src="/videos/hero-scene.mp4" />
        </div>
      </div>
    </section>
  );
}
