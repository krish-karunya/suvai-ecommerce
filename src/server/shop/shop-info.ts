import { connection } from "next/server";
import { cache } from "react";

import { readSettings, toShopInfo } from "@/server/services/shop-settings";
import type { CategoryLink, ShopInfo } from "@/shared/shop";

/**
 * The shop as every page frame shows it, from the saved settings (FR-023, FR-024). Read per
 * request, once however many parts of the page ask, so a change shows on the next page
 * load (FR-023 AC-1). Callers sit inside <Suspense>, so the rest of a page stays pre-built.
 */
export const getShopInfo = cache(async (): Promise<ShopInfo> => {
  await connection();
  return toShopInfo(await readSettings(), new Date());
});

/** Sample categories for the navigation until TASK-012 saves real ones (API-004). */
const SAMPLE_CATEGORIES: CategoryLink[] = [
  { name: "Vegetables", slug: "vegetables" },
  { name: "Dals & Pulses", slug: "dals-pulses" },
  { name: "Rice & Flour", slug: "rice-flour" },
  { name: "Spices", slug: "spices" },
  { name: "Oils & Ghee", slug: "oils-ghee" },
  { name: "Dairy", slug: "dairy" },
];

export function getTopCategories(): Promise<CategoryLink[]> {
  return Promise.resolve(SAMPLE_CATEGORIES);
}
