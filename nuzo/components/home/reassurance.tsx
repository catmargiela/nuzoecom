import type { ComponentType, SVGProps } from "react";
import { SITE } from "@/lib/site";
import { BoxIcon, HeadsetIcon, ShieldIcon, TruckIcon } from "../ui/icons";

interface Commitment {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  text: string;
  href?: string;
}

const ITEMS: readonly Commitment[] = [
  { icon: TruckIcon, title: "Livraison suivie", text: "7 à 15 jours ouvrés" },
  { icon: BoxIcon, title: "Retours faciles", text: "14 jours après réception" },
  { icon: ShieldIcon, title: "Paiement sécurisé", text: "100 % sécurisé" },
  {
    icon: HeadsetIcon,
    title: "Une question ?",
    text: "Notre équipe vous répond",
    href: `mailto:${SITE.email}`,
  },
];

function CommitmentContent({ icon: Icon, title, text }: Commitment) {
  return (
    <>
      <Icon className="shrink-0 text-[2.4rem] text-ink-soft" />
      <span className="flex flex-col leading-snug">
        <span className="text-[1.02rem]">{title}</span>
        <span className="text-[0.92rem] text-ink-soft">{text}</span>
      </span>
    </>
  );
}

export function Reassurance() {
  return (
    <section aria-label="Nos engagements" className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-14">
      <ul className="grid grid-cols-2 gap-y-8 lg:grid-cols-4 lg:divide-x lg:divide-line">
        {ITEMS.map((item) => (
          <li key={item.title} className="flex justify-center px-3">
            {item.href ? (
              <a href={item.href} className="flex items-center gap-4 transition-colors hover:text-mauve-deep">
                <CommitmentContent {...item} />
              </a>
            ) : (
              <span className="flex items-center gap-4">
                <CommitmentContent {...item} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
