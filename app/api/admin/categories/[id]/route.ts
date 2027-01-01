import { requireAdmin } from "@/server/auth/guards";
import { route } from "@/server/http/route";
import { deleteCategory, updateCategory } from "@/server/services/categories";
import { adminCategorySchema, categoryIdParamsSchema, categoryUpdateSchema } from "@/shared/schemas/category";

/** API-052: rename, reorder or switch on / off; 409 CONFLICT when someone saved in between. */
export const PATCH = route(
  { api: "API-052", params: categoryIdParamsSchema, body: categoryUpdateSchema },
  async ({ request, params, body }) => {
    await requireAdmin(request);
    return Response.json(adminCategorySchema.parse(await updateCategory(params.id, body)));
  },
);

/** API-053: 409 IN_USE while any product or dish uses the category (FR-027 AC-1, DEC-77). */
export const DELETE = route(
  { api: "API-053", params: categoryIdParamsSchema },
  async ({ request, params }) => {
    await requireAdmin(request);
    await deleteCategory(params.id);
    return new Response(null, { status: 204 });
  },
);
