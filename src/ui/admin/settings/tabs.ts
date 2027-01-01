/** The tabs of A16 Settings, in order. `?tab=hours` opens one directly (DD-02). */
export const SETTINGS_TABS = ["profile", "hours", "delivery", "rules", "policies", "data"] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const SETTINGS_TAB_NAMES: Record<SettingsTab, string> = {
  profile: "Shop profile",
  hours: "Hours & holidays",
  delivery: "Delivery areas",
  rules: "Order rules",
  policies: "Policies",
  data: "Data & demo",
};

export function settingsTabOf(value: string | string[] | undefined): SettingsTab {
  return SETTINGS_TABS.find((tab) => tab === value) ?? "profile";
}
