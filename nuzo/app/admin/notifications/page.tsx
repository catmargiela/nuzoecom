import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseUnavailable } from "@/components/account/account-notice";
import { AdminCard, AdminEmpty, AdminPage, AdminSkeleton } from "@/components/admin/admin-ui";
import { MarkAdminNotificationsSeen } from "@/components/admin/mark-admin-notifications-seen";
import { listAdminNotifications } from "@/lib/admin/notifications";
import { requireAdmin } from "@/lib/admin/session";
import { getDb } from "@/lib/db/client";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Notifications · Back-office" };

async function Notifications() {
  const email = await requireAdmin();
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const notifications = await listAdminNotifications(db, email);

  return (
    <AdminPage narrow title="Notifications">
      {notifications.length > 0 ? <MarkAdminNotificationsSeen /> : null}
      <AdminCard flush>
        {notifications.length === 0 ? (
          <AdminEmpty title="Aucune notification pour le moment">Les nouvelles commandes apparaîtront ici.</AdminEmpty>
        ) : (
          <ul className="divide-y divide-[#ebebeb]">
            {notifications.map((notification) => (
              <li key={notification.id}>
                <Link href={notification.href} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#f7f7f7]">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.unread ? "bg-[#005bd3]" : "bg-transparent"}`}
                  />
                  <span className="flex-1">
                    <span className={notification.unread ? "font-semibold" : ""}>
                      {notification.title}
                      {notification.unread ? <span className="sr-only"> (nouveau)</span> : null}
                    </span>
                    <span className="block text-ink-soft">{notification.message}</span>
                  </span>
                  <span className="text-xs text-ink-soft">{formatDateTime(notification.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </AdminPage>
  );
}

export default function AdminNotificationsPage() {
  return (
    <Suspense fallback={<AdminSkeleton title="Notifications" />}>
      <Notifications />
    </Suspense>
  );
}
