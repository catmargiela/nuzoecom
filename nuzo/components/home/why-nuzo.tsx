import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import deliveryPhoto from "@/assets/images/promise-delivery.webp";
import loyaltyPhoto from "@/assets/images/promise-loyalty.webp";
import paymentPhoto from "@/assets/images/promise-payment.webp";
import returnsPhoto from "@/assets/images/promise-returns.webp";
import { FREE_SHIPPING_POINTS, POINTS_PER_EURO } from "@/lib/loyalty/rules";
import { routes } from "@/lib/routes";
import { BoxIcon, GiftIcon, ShieldIcon, TruckIcon } from "../ui/icons";

interface Commitment {
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Decorative still life filling the arch; its upper third is bare wall, where the icon sits. */
  readonly photo: StaticImageData;
  readonly title: string;
  readonly text: string;
  readonly href?: string;
}

const PROMISES: readonly Commitment[] = [
  {
    icon: TruckIcon,
    photo: deliveryPhoto,
    title: "Livraison suivie",
    text: "7 à 15 jours ouvrés, suivie à chaque étape",
    href: routes.shippingPolicy,
  },
  {
    icon: BoxIcon,
    photo: returnsPhoto,
    title: "Retours faciles",
    text: "14 jours pour changer d’avis",
    href: routes.returnsPolicy,
  },
  {
    icon: ShieldIcon,
    photo: paymentPhoto,
    title: "Paiement sécurisé",
    text: "Carte bancaire chiffrée, via Stripe",
  },
  {
    icon: GiftIcon,
    photo: loyaltyPhoto,
    title: "Points fidélité",
    text: `${POINTS_PER_EURO} point par euro, livraison offerte dès ${FREE_SHIPPING_POINTS} points`,
    href: routes.loyalty,
  },
];

function PromiseContent({ icon: Icon, photo, title, text }: Commitment) {
  return (
    <>
      <span className="relative flex aspect-[180/168] w-full max-w-[12rem] justify-center overflow-hidden rounded-t-full bg-shell shadow-[0_26px_48px_-34px_rgba(90,50,54,0.55)]">
        <Image
          src={photo}
          alt=""
          fill
          placeholder="blur"
          sizes="(min-width: 640px) 192px, 45vw"
          className="object-cover object-bottom transition-transform duration-700 group-hover:scale-105"
        />
        {/* Inner arch outline, like an engraved frame. */}
        <span aria-hidden="true" className="absolute inset-2.5 rounded-t-full border border-white/70" />
        <span className="relative mt-4 flex size-10 items-center sm:mt-5 sm:size-12 justify-center rounded-full bg-ivory/90 shadow-[0_10px_24px_-14px_rgba(90,50,54,0.6)] ring-1 ring-white transition-transform duration-500 group-hover:-translate-y-1">
          <Icon className="text-[1.2rem] text-mauve sm:text-[1.45rem]" />
        </span>
      </span>
      <span className="mt-5 font-display text-[1.45rem] leading-none italic">{title}</span>
      <span
        aria-hidden="true"
        className="mt-3 h-px w-10 bg-line transition-all duration-500 group-hover:w-16 group-hover:bg-mauve"
      />
      <span className="mt-3 max-w-[12rem] text-[0.92rem] leading-snug text-ink-soft">{text}</span>
    </>
  );
}

export function WhyNuzo() {
  return (
    <section
      aria-labelledby="why-nuzo"
      className="mx-auto max-w-6xl px-5 pt-12 lg:px-10 lg:pt-14"
    >
      <div className="mb-10 flex items-center gap-6">
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
        <h2 id="why-nuzo" className="font-display text-[2.2rem] italic sm:text-[2.6rem]">
          Pourquoi NUZO
        </h2>
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
        {PROMISES.map((item) => (
          <li key={item.title}>
            {item.href ? (
              <Link
                href={item.href}
                className="group flex flex-col items-center text-center"
              >
                <PromiseContent {...item} />
              </Link>
            ) : (
              <div className="group flex flex-col items-center text-center">
                <PromiseContent {...item} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
