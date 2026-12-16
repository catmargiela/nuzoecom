"use server";

import { sessionEmail } from "../auth/session-email";
import { getDb } from "../db/client";
import { markNotificationsSeen } from "./notifications";

/** Called by the notifications page once it is on screen, so prefetches never mark anything read. */
export async function markNotificationsSeenAction(): Promise<void> {
  const email = await sessionEmail();
  const db = getDb();
  if (!email || !db) return;
  await markNotificationsSeen(db, email);
}
