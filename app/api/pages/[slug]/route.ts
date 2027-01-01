import { z } from "zod";

import { AppError } from "@/server/errors";
import { route } from "@/server/http/route";
import { getInfoPage } from "@/server/shop/public-shop";
import { INFO_PAGES, infoPageSchema } from "@/shared/shop";

const paramsSchema = z.strictObject({ slug: z.string().max(40) });

/** API-002: one information page (FR-020). Unknown pages are 404. */
export const GET = route({ api: "API-002", params: paramsSchema, cache: "catalogue" }, async ({ params }) => {
  const slug = INFO_PAGES.find((page) => page === params.slug);
  if (!slug) {
    throw new AppError("NOT_FOUND", { message: "This page doesn't exist" });
  }
  return Response.json(infoPageSchema.parse(await getInfoPage(slug)));
});
