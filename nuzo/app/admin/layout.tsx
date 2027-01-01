import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminAutoRefresh } from "@/components/admin/admin-auto-refresh";
import type { MenuCounters } from "@/components/admin/admin-nav";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminTheme } from "@/components/admin/admin-theme";
import { getAdminCounters } from "@/lib/admin/dashboard";
import { countUnreadAdminNotifications } from "@/lib/admin/notifications";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import "./admin.css";

export const metadata: Metadata = { title: "Back-office", robots: { index: false, follow: false } };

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
      <AdminShell adminEmail={adminEmail} counters={counters}>
        {children}
      </AdminShell>
    </>
  );
}

/**
 * Back office: the layout hides everything from non-admins; every page and action checks
 * again. AdminTheme switches the look and hides the shop's header and footer (admin.css).
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminTheme>
      <Suspense fallback={<div className="h-16 border-b border-line bg-ivory" />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </AdminTheme>
  );
}
