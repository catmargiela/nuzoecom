import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminAutoRefresh } from "@/components/admin/admin-auto-refresh";
import { getAdminCounters, type AdminCounters } from "@/lib/admin/dashboard";
import { countUnreadAdminNotifications } from "@/lib/admin/notifications";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Back-office", robots: { index: false, follow: false } };

interface MenuCounters extends AdminCounters {
  /** Back-office notifications not seen yet. */
  readonly notifications: number;
}

interface AdminLink {
  readonly label: string;
  readonly href: string;
  /** Counter shown as a badge: what is waiting in that section. */
  readonly badge?: keyof MenuCounters;
}

const LINKS: readonly AdminLink[] = [
  { label: "Tableau de bord", href: routes.admin },
  { label: "Notifications", href: routes.adminNotifications, badge: "notifications" },
  { label: "E-mails", href: routes.adminEmails },
  { label: "Commandes", href: routes.adminOrders, badge: "toPrepare" },
  { label: "Retours", href: routes.adminReturns, badge: "returns" },
  { label: "Produits", href: routes.adminProducts },
  { label: "Avis", href: routes.adminReviews },
  { label: "Clients", href: routes.adminCustomers },
  { label: "Demandes clients", href: routes.adminSupport, badge: "openRequests" },
  { label: "Paiements à vérifier", href: routes.adminFailedCheckouts, badge: "failedPayments" },
];

async function loadCounters(adminEmail: string): Promise<MenuCounters | null> {
  const db = getDb();
  if (!db) return null;
  // The menu must still show if the counters fail; the pages report the outage themselves.
  return Promise.all([getAdminCounters(db), countUnreadAdminNotifications(db, adminEmail)])
    .then(([counters, notifications]) => ({ ...counters, notifications }))
    .catch((cause: unknown) => {
      console.error("[admin] Counters unavailable:", cause instanceof Error ? cause.name : "unknown error");
      return null;
    });
}

interface AdminGateProps {
  children: ReactNode;
}

/** Nothing of the back office, not even its menu, reaches someone who is not an admin. */
async function AdminGate({ children }: AdminGateProps) {
  const adminEmail = await requireAdmin();
  const counters = await loadCounters(adminEmail);
  return (
    <>
      <AdminAutoRefresh />
      <p className="eyebrow">Back-office</p>
      <nav aria-label="Back-office" className="mt-4 flex flex-wrap gap-2 border-b border-line pb-5">
        {LINKS.map((link) => {
          const waiting = link.badge && counters ? counters[link.badge] : 0;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-1.5 hover:border-mauve hover:text-mauve-deep"
            >
              {link.label}
              {waiting > 0 ? (
                <span className="rounded-full bg-mauve px-2 text-sm text-ivory">
                  {waiting}
                  <span className="sr-only"> en attente</span>
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
      <div className="mt-8">{children}</div>
    </>
  );
}

/** Back office: the layout hides everything from non-admins; every page and action checks again. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-10">
      <Suspense fallback={<div className="h-96" />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}
