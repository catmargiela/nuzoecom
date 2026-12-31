import Link from "next/link";
import type { Notification } from "@/lib/account/notifications";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ACCOUNT_LINK, ACCOUNT_PANEL } from "./account-ui";

const MAX_SHOWN = 3;

interface RecentNotificationsProps {
  notifications: readonly Notification[];
}

/** Latest news of the orders and replies from the shop. */
export function RecentNotifications({ notifications }: RecentNotificationsProps) {
  if (notifications.length === 0) return null;
  return (
    <section className={`p-5 sm:p-7 ${ACCOUNT_PANEL}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl italic">Dernières nouvelles</h2>
        <Link href={routes.notifications} className={`shrink-0 ${ACCOUNT_LINK}`}>
          Tout voir<span className="sr-only"> : mes notifications</span>
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {notifications.slice(0, MAX_SHOWN).map((notification) => (
          <li key={notification.id}>
            <Link href={notification.href} className="flex gap-3 py-3 transition-colors hover:text-mauve-deep">
              <span aria-hidden="true" className={`mt-2 size-2 shrink-0 rounded-full ${notification.unread ? "bg-mauve" : "bg-line"}`} />
              <span className="min-w-0">
                <span className="block leading-snug wrap-anywhere">
                  {notification.message}
                  {notification.unread ? <span className="sr-only"> (nouveau)</span> : null}
                </span>
                <span className="block text-sm text-ink-soft">
                  {notification.title}, {formatDate(notification.createdAt)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
