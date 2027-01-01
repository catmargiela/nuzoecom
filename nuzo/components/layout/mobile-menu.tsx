"use client";

import Link from "next/link";
import { useState } from "react";
import { routes, type NavLink } from "@/lib/routes";
import { useShopSettings } from "../settings-provider";
import { HeaderLogo } from "../brand/logo";
import { IconButton } from "../ui/icon-button";
import { CloseIcon, MailIcon, MenuIcon } from "../ui/icons";
import { Sheet } from "../ui/sheet";

interface MenuGroupProps {
  title: string;
  links: readonly NavLink[];
  onNavigate: () => void;
}

function MenuGroup({ title, links, onNavigate }: MenuGroupProps) {
  return (
    <div>
      <p className="eyebrow">{title}</p>
      <ul className="mt-3 space-y-1">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} onClick={onNavigate} className="block py-1.5 font-display text-2xl">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface MobileMenuProps {
  shop: readonly NavLink[];
  collections: readonly NavLink[];
}

export function MobileMenu({ shop, collections }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const { contactEmail } = useShopSettings();
  const close = (): void => setOpen(false);

  return (
    <>
      <IconButton label="Ouvrir le menu" onClick={() => setOpen(true)} className="lg:hidden">
        <MenuIcon />
      </IconButton>
      <Sheet open={open} onClose={close} side="left" label="Menu">
        <nav aria-label="Menu principal" className="flex h-full flex-col overflow-y-auto bg-ivory px-7 py-5">
          <div className="flex items-start justify-between">
            <HeaderLogo />
            <IconButton label="Fermer le menu" onClick={close}>
              <CloseIcon />
            </IconButton>
          </div>
          <div className="mt-10 space-y-8">
            <MenuGroup title="Boutique" links={shop} onNavigate={close} />
            {collections.length > 0 ? <MenuGroup title="Collections" links={collections} onNavigate={close} /> : null}
            <MenuGroup
              title="La maison"
              links={[
                { label: "Accueil", href: routes.home },
                { label: "À propos", href: routes.about },
                { label: "Mon espace", href: routes.account },
              ]}
              onNavigate={close}
            />
          </div>
          <a href={`mailto:${contactEmail}`} className="mt-auto flex items-center gap-3 pt-10 text-ink-soft">
            <MailIcon className="text-xl" />
            {contactEmail}
          </a>
        </nav>
      </Sheet>
    </>
  );
}
