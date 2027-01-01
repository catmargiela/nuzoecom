import Link from "next/link";
import type { ReactNode } from "react";
import { routes } from "@/lib/routes";
import { ArchMark } from "../brand/logo";
import { BellIcon } from "../ui/icons";
import { AdminMobileNav } from "./admin-mobile-nav";
import { AdminNav, type MenuCounters } from "./admin-nav";

interface AdminShellProps {
  adminEmail: string;
  counters: MenuCounters | null;
  children: ReactNode;
}

/** Frame of the back office: ivory top bar with the arch, blush side menu, page on the shop's cream. */
export function AdminShell({ adminEmail, counters, children }: AdminShellProps) {
  const unread = counters?.notifications ?? 0;
  return (
    <>
      <div className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-line bg-ivory px-2 sm:px-5">
        <AdminMobileNav counters={counters} />
        <Link href={routes.admin} aria-label="NUZO, accueil du back-office" className="flex items-center gap-2.5 rounded-[4px] px-1.5 py-1">
          <ArchMark className="h-9 w-auto" />
          <span className="font-display text-[1.55rem] leading-none font-medium tracking-[0.3em] text-ink-soft">NUZO</span>
        </Link>
        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href={routes.adminNotifications}
            aria-label={unread > 0 ? `Notifications, ${unread} non lues` : "Notifications"}
            className="relative inline-flex size-11 items-center justify-center rounded-full text-xl text-ink-soft transition-colors hover:bg-blush hover:text-ink"
          >
            <BellIcon />
            {unread > 0 ? (
              <span aria-hidden="true" className="absolute top-1 right-1 min-w-4 rounded-full bg-mauve px-1 text-center text-[0.7rem] leading-4 font-semibold text-ivory">
                {unread}
              </span>
            ) : null}
          </Link>
          <Link href={routes.account} title={adminEmail} aria-label={`Mon compte, ${adminEmail}`} className="flex min-h-11 items-center gap-2 rounded-full px-1.5 transition-colors hover:bg-blush">
            <span className="hidden max-w-56 truncate text-sm text-ink-soft sm:block">{adminEmail}</span>
            <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full bg-petal text-xs font-semibold text-ink uppercase">
              {adminEmail.slice(0, 2)}
            </span>
          </Link>
        </div>
      </div>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] border-r border-line bg-blush/70 lg:block">
          <AdminNav counters={counters} />
        </aside>
        <div className="min-w-0 px-5 py-5 pb-16 lg:px-8 lg:py-6">{children}</div>
      </div>
    </>
  );
}
