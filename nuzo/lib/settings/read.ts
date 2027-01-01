import "server-only";
import { shopSettings } from "../db/catalog-schema";
import type { Database } from "../db/client";
import type { ShopSettings } from "./types";

/** Fresh read, no cache: also used at payment time. The table always holds one row. */
export async function readSettings(db: Database): Promise<ShopSettings> {
  const [row] = await db.select().from(shopSettings);
  if (!row) throw new Error("shop_settings is empty");
  const { deliveryMinDays, deliveryMaxDays, ...settings } = row;
  return { ...settings, deliveryDays: { min: deliveryMinDays, max: deliveryMaxDays } };
}
