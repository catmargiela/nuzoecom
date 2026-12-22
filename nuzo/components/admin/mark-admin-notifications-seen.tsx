"use client";

import { useEffect } from "react";
import { markAdminNotificationsSeenAction } from "@/lib/admin/notification-actions";

/** Marks the back-office notifications as read once they have been displayed. Renders nothing. */
export function MarkAdminNotificationsSeen() {
  useEffect(() => {
    markAdminNotificationsSeenAction().catch((cause: unknown) => {
      console.warn("[admin-notifications] mark seen failed", cause instanceof Error ? cause.name : cause);
    });
  }, []);
  return null;
}
