"use server";

import { getDb } from "../db/client";
import { markAdminNotificationsSeen } from "./notifications";
import { adminFromSession } from "./session";

/** Called once the back-office notifications are on screen, so prefetches never mark anything read. */
export async function markAdminNotificationsSeenAction(): Promise<void> {
  const email = await adminFromSession();
  const db = getDb();
  if (!email || !db) return;
  await markAdminNotificationsSeen(db, email);
}
