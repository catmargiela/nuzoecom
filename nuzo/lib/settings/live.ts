import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "../db/client";
import { readSettings } from "./read";
import { DEFAULT_SETTINGS, type ShopSettings } from "./types";

export const SETTINGS_TAG = "settings";

/** Last settings read by this server: better than the defaults when the database is down. */
let lastRead: ShopSettings | null = null;

/** For pages: cached for a minute, like the catalog (see getCatalog for the lifetimes). */
export async function getShopSettings(): Promise<ShopSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  const db = getDb();
  if (!db) {
    cacheLife({ stale: 300, revalidate: 1, expire: 300 });
    return DEFAULT_SETTINGS;
  }
  try {
    lastRead = await readSettings(db);
    cacheLife("minutes");
    return lastRead;
  } catch (cause: unknown) {
    cacheLife({ stale: 300, revalidate: 5, expire: 300 });
    console.error("[settings] Unavailable:", cause instanceof Error ? cause.name : "unknown error");
    return lastRead ?? DEFAULT_SETTINGS;
  }
}
