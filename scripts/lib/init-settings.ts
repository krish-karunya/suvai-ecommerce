import { SHOP_SETTINGS_ID, ShopSettingsModel } from "@/server/db/models/shop-settings";
import { defaultSettings } from "@/server/services/shop-settings";

import type { ClientSession } from "mongoose";

/**
 * Creates the shop settings with the PRD defaults (database §9.1, P-18) and sample hours.
 * Settings that exist already are never changed. Returns whether they were created.
 */
export async function initSettings(session?: ClientSession): Promise<boolean> {
  const options = session ? { session } : {};
  if (await ShopSettingsModel.exists({ _id: SHOP_SETTINGS_ID }).setOptions(options)) {
    return false;
  }
  await new ShopSettingsModel(defaultSettings()).save(options);
  return true;
}
