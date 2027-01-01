"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdminAlert } from "@/lib/admin/use-admin-alert";
import { routes } from "@/lib/routes";
import { BellIcon } from "../ui/icons";

const TITLE_PREFIX = /^\(\d+\) /;

/** "(2) NUZO…" in the tab title while notifications wait, so the tab itself shows it. */
function useTitleCount(unread: number): void {
  const pathname = usePathname();
  useEffect(() => {
    const base = document.title.replace(TITLE_PREFIX, "");
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
    return () => {
      document.title = document.title.replace(TITLE_PREFIX, "");
    };
  }, [unread, pathname]);
}

function canAskPermission(): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "default";
}

/**
 * For the admin, on every page of the site: a bell with the number of new
 * notifications, a toast when a new one arrives, and a system notification when
 * the browser allows it. Renders nothing for everyone else.
 */
export function AdminAlert() {
  const state = useAdminAlert();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const unread = state?.alert.unread ?? 0;
  useTitleCount(unread);

  if (!state || unread === 0) return null;
  const toast = state.fresh && state.fresh.id !== dismissed ? state.fresh : null;
  const close = (): void => setDismissed(toast?.id ?? null);
  const askable = !asked && canAskPermission();
  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3">
      {toast ? (
        <div role="status" className="w-80 rounded-[6px] border border-mauve bg-ivory p-4 shadow-lg">
          <p className="font-semibold">{toast.title}</p>
          <p className="text-ink-soft">{toast.message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <Link href={toast.href} onClick={close} className="text-mauve-deep underline underline-offset-4">
              Voir
            </Link>
            {askable ? (
              <button
                type="button"
                onClick={() => {
                  setAsked(true);
                  void Notification.requestPermission();
                }}
                className="text-mauve-deep underline underline-offset-4"
              >
                Recevoir les alertes sur cet ordinateur
              </button>
            ) : null}
            <button type="button" onClick={close} className="ml-auto text-ink-soft hover:text-ink">
              Fermer
            </button>
          </div>
        </div>
      ) : null}
      {/* Hidden in the back office, whose top bar has its own bell. */}
      <Link
        data-site-chrome
        href={routes.adminNotifications}
        className="inline-flex items-center gap-2 rounded-full bg-mauve px-5 py-2 text-ivory shadow-lg transition-colors hover:bg-mauve-deep"
      >
        <BellIcon className="text-xl" />
        <span>
          {unread}
          <span className="sr-only"> nouvelle{unread > 1 ? "s" : ""} notification{unread > 1 ? "s" : ""}</span>
        </span>
      </Link>
    </div>
  );
}
