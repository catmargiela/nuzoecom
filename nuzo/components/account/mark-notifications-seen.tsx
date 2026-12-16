"use client";

import { useEffect } from "react";
import { markNotificationsSeenAction } from "@/lib/account/notification-actions";

/** Marks the notifications as read once they have actually been displayed. Renders nothing. */
export function MarkNotificationsSeen() {
  useEffect(() => {
    markNotificationsSeenAction().catch((cause: unknown) => {
      console.warn("[notifications] mark seen failed", cause instanceof Error ? cause.name : cause);
    });
  }, []);
  return null;
}
