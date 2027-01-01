import { route } from "@/server/http/route";
import { getPublicShop } from "@/server/shop/public-shop";
import { publicShopSchema } from "@/shared/shop";

/** API-001: the shop's profile, state, hours, delivery areas and order rules, for everyone. */
export const GET = route({ api: "API-001", cache: "catalogue" }, async () =>
  Response.json(publicShopSchema.parse(await getPublicShop())),
);
