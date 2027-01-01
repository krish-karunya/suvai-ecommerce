import { SHOP_SETTINGS_ID, ShopSettingsModel } from "@/server/db/models/shop-settings";

import type { ClientSession } from "mongoose";

const SUNDAY = 0;
const DAYS = [0, 1, 2, 3, 4, 5, 6];

/** ₹25. DEC-29: every order pays for delivery, so this must not start at ₹0. */
const STARTING_CHARGE_PAISE = 2500;

/**
 * Creates the shop settings with the PRD defaults (database §9.1, P-18) and sample hours.
 * Settings that exist already are never changed. Returns whether they were created.
 */
export async function initSettings(session?: ClientSession): Promise<boolean> {
  const options = session ? { session } : {};
  if (await ShopSettingsModel.exists({ _id: SHOP_SETTINGS_ID }).setOptions(options)) {
    return false;
  }
  const settings = new ShopSettingsModel({
    weeklyHours: DAYS.map((day) =>
      day === SUNDAY ? { day, closed: true } : { day, closed: false, open: "08:00", close: "21:00" },
    ),
    sameDayCutoff: "18:00",
    fixedChargePaise: STARTING_CHARGE_PAISE,
  });
  await settings.save(options);
  return true;
}
