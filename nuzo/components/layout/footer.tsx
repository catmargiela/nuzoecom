import Link from "next/link";
import { getShopNavigation } from "@/lib/catalog/navigation";
import { routes, type NavLink } from "@/lib/routes";
import { getShopSettings } from "@/lib/settings/live";
import { SITE } from "@/lib/site";
import { BrandLockup } from "../brand/logo";
import { MailIcon } from "../ui/icons";

const HOUSE_LINKS: readonly NavLink[] = [
  { label: "À propos", href: routes.about },
  { label: "Mon espace", href: routes.account },
  { label: "Livraison", href: routes.shippingPolicy },
  { label: "Retours et remboursements", href: routes.returnsPolicy },
  { label: "Confidentialité et cookies", href: routes.privacyPolicy },
  { label: "CGV", href: routes.terms },
  { label: "Mentions légales", href: routes.legalNotice },
];

interface FooterColumnProps {
  title: string;
  links: readonly NavLink[];
}

function FooterColumn({ title, links }: FooterColumnProps) {
  return (
    <div>
      <h2 className="eyebrow">{title}</h2>
      <ul className="mt-4 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="transition-colors hover:text-mauve-deep">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export async function Footer() {
  const { contactEmail } = await getShopSettings();
  const { shop, collections } = await getShopNavigation();
  return (
    <footer data-site-chrome className="border-t border-line bg-shell/55">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10 lg:py-16">
        <div className="flex flex-col items-center text-center sm:col-span-3 lg:col-span-1">
          <BrandLockup />
          <p className="mt-6 font-display text-2xl italic">{SITE.tagline}</p>
          <a
            href={`mailto:${contactEmail}`}
            className="mt-4 inline-flex items-center gap-2.5 text-ink-soft transition-colors hover:text-mauve-deep"
          >
            <MailIcon className="text-xl" />
            {contactEmail}
          </a>
        </div>
        <FooterColumn title="Boutique" links={shop} />
        <FooterColumn title="Collections" links={collections} />
        <FooterColumn title="La maison" links={HOUSE_LINKS} />
      </div>
      <div className="border-t border-line/80">
        <p className="mx-auto max-w-7xl px-5 py-5 text-center text-sm text-ink-soft lg:px-10 lg:text-left">
          © NUZO · {SITE.baseline}
        </p>
      </div>
    </footer>
  );
}
