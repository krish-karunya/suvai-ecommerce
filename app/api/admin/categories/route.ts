import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { createCategory, listCategories } from "@/server/services/categories";
import {
  adminCategoryListSchema,
  adminCategorySchema,
  categoryInputSchema,
  categoryTypeQuerySchema,
} from "@/shared/schemas/category";

/** API-050: every category of one type, with how many products or dishes use it (FR-027). */
export const GET = route({ api: "API-050", query: categoryTypeQuerySchema }, async ({ request, query }) => {
  await requireAdmin(request);
  return Response.json(adminCategoryListSchema.parse({ items: await listCategories(query.type) }));
});

/** API-051: 409 DUPLICATE when the type already has a category with this name. */
export const POST = route({ api: "API-051", body: categoryInputSchema }, async ({ request, body }) => {
  await requireAdmin(request);
  return Response.json(adminCategorySchema.parse(await createCategory(body)), { status: 201 });
});
