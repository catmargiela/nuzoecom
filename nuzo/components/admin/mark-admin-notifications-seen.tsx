"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { NOTIFICATIONS_SEEN_EVENT } from "@/lib/admin/alert-memory";
import { markAdminNotificationsSeenAction } from "@/lib/admin/notification-actions";

/** Marks the back-office notifications as read once they have been displayed. Renders nothing. */
export function MarkAdminNotificationsSeen() {
  const router = useRouter();
  useEffect(() => {
    markAdminNotificationsSeenAction()
      .then(() => {
        // The bell, the tab title and the menu badge drop their count; the list keeps every entry.
        window.dispatchEvent(new Event(NOTIFICATIONS_SEEN_EVENT));
        router.refresh();
      })
      .catch((cause: unknown) => {
        console.warn("[admin-notifications] mark seen failed", cause instanceof Error ? cause.name : cause);
      });
  }, [router]);
  return null;
}
