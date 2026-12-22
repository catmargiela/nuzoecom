"use server";

import { getDb } from "../db/client";
import { countUnreadAdminNotifications, listAdminNotifications, markAdminNotificationsSeen } from "./notifications";
import { adminFromSession } from "./session";

/** Called once the back-office notifications are on screen, so prefetches never mark anything read. */
export async function markAdminNotificationsSeenAction(): Promise<void> {
  const email = await adminFromSession();
  const db = getDb();
  if (!email || !db) return;
  await markAdminNotificationsSeen(db, email);
}

export interface AdminAlert {
  readonly unread: number;
  /** The newest unread notification, to show in the alert. */
  readonly latest: { readonly id: string; readonly title: string; readonly message: string; readonly href: string } | null;
}

/** Polled by the admin's browser on every page: how many notifications wait, and the newest. */
export async function getAdminAlertAction(): Promise<AdminAlert | null> {
  const email = await adminFromSession();
  const db = getDb();
  if (!email || !db) return null;
  const unread = await countUnreadAdminNotifications(db, email);
  if (unread === 0) return { unread, latest: null };
  const [newest] = await listAdminNotifications(db, email);
  const latest = newest?.unread ? { id: newest.id, title: newest.title, message: newest.message, href: newest.href } : null;
  return { unread, latest };
}
