"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import type { AdminCounters } from "@/lib/admin/dashboard";
import { routes } from "@/lib/routes";
import { BagIcon, BellIcon, HomeIcon, MailIcon, StoreIcon, TagIcon, UserIcon } from "../ui/icons";

export interface MenuCounters extends AdminCounters {
  /** Back-office notifications not seen yet. */
  readonly notifications: number;
}

interface AdminLink {
  readonly label: string;
  readonly href: string;
  /** Counter shown as a badge: what is waiting in that section. */
  readonly badge?: keyof MenuCounters;
}

interface AdminSection extends AdminLink {
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
  readonly children?: readonly AdminLink[];
}

const SECTIONS: readonly AdminSection[] = [
  { label: "Accueil", href: routes.admin, icon: HomeIcon },
  {
    label: "Commandes",
    href: routes.adminOrders,
    icon: BagIcon,
    badge: "toPrepare",
    children: [
      { label: "Retours", href: routes.adminReturns, badge: "returns" },
      { label: "Paiements à vérifier", href: routes.adminFailedCheckouts, badge: "failedPayments" },
    ],
  },
  { label: "Produits", href: routes.adminProducts, icon: TagIcon, children: [{ label: "Avis", href: routes.adminReviews }] },
  {
    label: "Clients",
    href: routes.adminCustomers,
    icon: UserIcon,
    children: [{ label: "Demandes clients", href: routes.adminSupport, badge: "openRequests" }],
  },
  { label: "Notifications", href: routes.adminNotifications, icon: BellIcon, badge: "notifications" },
  { label: "E-mails", href: routes.adminEmails, icon: MailIcon },
];

const ITEM =
  "flex min-h-9 items-center gap-2.5 rounded-[10px] px-3 py-1.5 transition-colors hover:bg-ivory/70 aria-[current=page]:bg-ivory aria-[current=page]:font-medium aria-[current=page]:text-mauve-deep aria-[current=page]:shadow-[0_10px_24px_-18px_rgba(90,50,54,0.6)] max-lg:min-h-11";

function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || (href !== routes.admin && pathname.startsWith(`${href}/`));
}

interface CountProps {
  waiting: number;
}

function Count({ waiting }: CountProps) {
  if (waiting <= 0) return null;
  return (
    <span className="ml-auto min-w-5 rounded-full bg-mauve px-1.5 text-center text-xs text-ivory">
      {waiting}
      <span className="sr-only"> en attente</span>
    </span>
  );
}

interface AdminNavProps {
  counters: MenuCounters | null;
  onNavigate?: () => void;
}

export function AdminNav({ counters, onNavigate }: AdminNavProps) {
  const pathname = usePathname();
  const waitingFor = (link: AdminLink): number => (link.badge && counters ? counters[link.badge] : 0);
  const currentPage = (href: string) => (isCurrent(pathname, href) ? "page" : undefined);

  return (
    <nav aria-label="Back-office" className="flex h-full flex-col gap-6 overflow-y-auto p-3">
      <ul className="space-y-0.5">
        {SECTIONS.map((section) => (
          <li key={section.href}>
            <Link href={section.href} onClick={onNavigate} aria-current={currentPage(section.href)} className={ITEM}>
              <section.icon className="shrink-0 text-xl text-mauve" />
              {section.label}
              <Count waiting={waitingFor(section)} />
            </Link>
            {section.children ? (
              <ul className="mt-0.5 space-y-0.5">
                {section.children.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} onClick={onNavigate} aria-current={currentPage(link.href)} className={`${ITEM} pl-[2.65rem] text-ink-soft`}>
                      {link.label}
                      <Count waiting={waitingFor(link)} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
      <div>
        <p className="px-3 pb-1 font-display text-lg text-ink-soft italic">Canal de vente</p>
        <Link href={routes.home} onClick={onNavigate} className={ITEM}>
          <StoreIcon className="shrink-0 text-xl text-mauve" />
          Boutique en ligne
        </Link>
      </div>
    </nav>
  );
}
