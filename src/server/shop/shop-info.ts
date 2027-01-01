import { connection } from "next/server";
import { cache } from "react";

import { listActiveCategories } from "@/server/services/categories";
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

/** The desktop category bar has room for this many (C01). */
export const NAV_CATEGORY_LIMIT = 6;

/**
 * Active product categories in display order, for the category bar and footer (API-004,
 * FR-027). Read per request like the shop's details, so a change shows on the next visit.
 */
export const getNavCategories = cache(async (): Promise<CategoryLink[]> => {
  await connection();
  const categories = await listActiveCategories("PRODUCT");
  return categories.slice(0, NAV_CATEGORY_LIMIT).map(({ name, slug }) => ({ name, slug }));
});
