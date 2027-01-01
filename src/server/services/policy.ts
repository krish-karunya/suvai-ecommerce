import { SHOP_SETTINGS_ID, ShopSettingsModel } from "@/server/db/models/shop-settings";

const FIRST_VERSION = 1;

/** Version of the Terms and Privacy Policy that customers accept now (FR-012, FR-020). */
export async function currentPolicyVersion(): Promise<number> {
  const settings = await ShopSettingsModel.findById(SHOP_SETTINGS_ID, { policyVersion: 1 }).lean();
  return settings?.policyVersion ?? FIRST_VERSION;
}
