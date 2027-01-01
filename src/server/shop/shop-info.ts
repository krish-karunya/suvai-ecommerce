import type { CategoryLink, ShopInfo } from "@/shared/shop";

/**
 * Sample shop data for the page frames, taken from the approved screens.
 * TASK-011 replaces it with the saved settings (API-001) and TASK-012 with the saved
 * categories (API-004). Contact details stay empty until the owner gives them (DD-10).
 */
const SAMPLE_SHOP: ShopInfo = {
  profile: { displayName: "SUVAI", address: null, phone: null, whatsapp: null },
  compliance: { fssaiNumber: null, grievanceOfficer: { designation: "Owner" } },
  status: { state: "OPEN", message: "Open now · Delivering today till 9 PM" },
  hours: [
    { day: 0, closed: true },
    { day: 1, open: "08:00", close: "21:00" },
    { day: 2, open: "08:00", close: "21:00" },
    { day: 3, open: "08:00", close: "21:00" },
    { day: 4, open: "08:00", close: "21:00" },
    { day: 5, open: "08:00", close: "21:00" },
    { day: 6, open: "08:00", close: "21:00" },
  ],
};

const SAMPLE_CATEGORIES: CategoryLink[] = [
  { name: "Vegetables", slug: "vegetables" },
  { name: "Dals & Pulses", slug: "dals-pulses" },
  { name: "Rice & Flour", slug: "rice-flour" },
  { name: "Spices", slug: "spices" },
  { name: "Oils & Ghee", slug: "oils-ghee" },
  { name: "Dairy", slug: "dairy" },
];

export function getShopInfo(): Promise<ShopInfo> {
  return Promise.resolve(SAMPLE_SHOP);
}

export function getTopCategories(): Promise<CategoryLink[]> {
  return Promise.resolve(SAMPLE_CATEGORIES);
}
