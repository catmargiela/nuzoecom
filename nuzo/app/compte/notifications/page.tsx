import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountNotice, DatabaseUnavailable } from "@/components/account/account-notice";
import { MarkNotificationsSeen } from "@/components/account/mark-notifications-seen";
import { listNotifications } from "@/lib/account/notifications";
import { requireAccount } from "@/lib/account/session";
import { getDb } from "@/lib/db/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Mes notifications", robots: { index: false } };

async function NotificationsContent() {
  const account = await requireAccount(routes.notifications);
  const db = getDb();
  if (!db) return <DatabaseUnavailable />;
  const notifications = await listNotifications(db, account.email);

  if (notifications.length === 0) {
    return <AccountNotice title="Aucune notification pour le moment.">Le suivi de vos commandes apparaîtra ici.</AccountNotice>;
  }
  return (
    <>
      <MarkNotificationsSeen />
      <ul className="divide-y divide-line border-y border-line">
        {notifications.map((notification) => (
          <li key={notification.id}>
            <Link href={notification.href} className="flex items-start gap-4 py-4 transition-colors hover:text-mauve-deep">
              <span
                aria-hidden="true"
                className={`mt-2 size-2.5 shrink-0 rounded-full ${notification.unread ? "bg-mauve" : "bg-transparent"}`}
              />
              <span className="flex-1">
                <span className="font-display text-xl">
                  {notification.title}
                  {notification.unread ? <span className="sr-only"> (nouveau)</span> : null}
                </span>
                <span className="block text-ink-soft">{notification.message}</span>
              </span>
              <span className="text-sm text-ink-soft">{formatDate(notification.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function NotificationsPage() {
  return (
    <section aria-labelledby="notifications-title">
      <h2 id="notifications-title" className="font-display text-4xl italic">Mes notifications</h2>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[4px] bg-shell/60" />}>
          <NotificationsContent />
        </Suspense>
      </div>
    </section>
  );
}
