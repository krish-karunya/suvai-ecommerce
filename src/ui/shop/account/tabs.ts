/** The tabs of the Account page (C18), in order. Usable by server and browser code. */
export const ACCOUNT_TABS = ["profile", "addresses", "security"] as const;
export type AccountTab = (typeof ACCOUNT_TABS)[number];

/** The design opens on the addresses. */
export function accountTabOf(value: string | string[] | undefined): AccountTab {
  return ACCOUNT_TABS.find((tab) => tab === value) ?? "addresses";
}
