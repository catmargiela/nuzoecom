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

/** Frame of the back office: black top bar, grey side menu, page on a light grey background. */
export function AdminShell({ adminEmail, counters, children }: AdminShellProps) {
  const unread = counters?.notifications ?? 0;
  return (
    <>
      <div className="sticky top-0 z-40 flex h-14 items-center gap-2 bg-[#1a1a1a] px-2 text-white sm:px-4">
        <AdminMobileNav counters={counters} />
        <Link href={routes.admin} aria-label="NUZO, accueil du back-office" className="focus-visible:outline-white focus-visible:-outline-offset-2 flex items-center gap-2.5 rounded-lg px-1.5 py-1">
          <ArchMark monogram="current" className="h-7 w-auto" />
          <span className="text-base font-bold tracking-[0.18em]">NUZO</span>
        </Link>
        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href={routes.adminNotifications}
            aria-label={unread > 0 ? `Notifications, ${unread} non lues` : "Notifications"}
            className="focus-visible:outline-white focus-visible:-outline-offset-2 relative inline-flex size-11 items-center justify-center rounded-lg text-xl hover:bg-white/10"
          >
            <BellIcon strokeWidth={1.7} />
            {unread > 0 ? (
              <span aria-hidden="true" className="absolute top-1 right-1 min-w-4 rounded-full bg-[#e51c00] px-1 text-center text-[0.65rem] leading-4 font-bold">
                {unread}
              </span>
            ) : null}
          </Link>
          <Link href={routes.account} title={adminEmail} aria-label={`Mon compte, ${adminEmail}`} className="focus-visible:outline-white focus-visible:-outline-offset-2 flex min-h-11 items-center gap-2 rounded-lg px-1.5 hover:bg-white/10">
            <span className="hidden max-w-56 truncate text-sm font-medium sm:block">{adminEmail}</span>
            <span aria-hidden="true" className="inline-flex size-7 items-center justify-center rounded-lg bg-[#36d6a5] text-xs font-bold text-[#1a1a1a] uppercase">
              {adminEmail.slice(0, 2)}
            </span>
          </Link>
        </div>
      </div>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] bg-[#ebebeb] lg:block">
          <AdminNav counters={counters} />
        </aside>
        <div className="min-w-0 px-4 py-5 pb-16 lg:px-8 lg:py-6">{children}</div>
      </div>
    </>
  );
}
