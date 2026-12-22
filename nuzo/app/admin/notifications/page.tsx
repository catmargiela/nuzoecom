import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { MarkAdminNotificationsSeen } from "@/components/admin/mark-admin-notifications-seen";
import { listAdminNotifications } from "@/lib/admin/notifications";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Notifications · Back-office" };

async function NotificationsList() {
  const email = await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const notifications = await listAdminNotifications(db, email);

  if (notifications.length === 0) {
    return <p className="text-ink-soft">Aucune notification pour le moment. Les nouvelles commandes apparaîtront ici.</p>;
  }
  return (
    <>
      <MarkAdminNotificationsSeen />
      <ul className="divide-y divide-line border-y border-line">
        {notifications.map((notification) => (
          <li key={notification.id}>
            <Link href={notification.href} className="flex items-start gap-4 py-4 transition-colors hover:text-mauve-deep">
              <span
                aria-hidden="true"
                className={`mt-2 size-2.5 shrink-0 rounded-full ${notification.unread ? "bg-mauve" : "bg-transparent"}`}
              />
              <span className="flex-1">
                <span className={`text-lg ${notification.unread ? "font-semibold" : ""}`}>
                  {notification.title}
                  {notification.unread ? <span className="sr-only"> (nouveau)</span> : null}
                </span>
                <span className="block text-ink-soft">{notification.message}</span>
              </span>
              <span className="text-sm text-ink-soft">{formatDateTime(notification.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AdminNotificationsPage() {
  return (
    <section aria-labelledby="admin-notifications" className="space-y-6">
      <h2 id="admin-notifications" className="font-display text-3xl">Notifications</h2>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
        <NotificationsList />
      </Suspense>
    </section>
  );
}
