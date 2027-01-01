import { route } from "@/server/http/route";
import { listActiveCategories } from "@/server/services/categories";
import { categoryTypeQuerySchema, publicCategoryListSchema } from "@/shared/schemas/category";

/** API-004: active categories of one type, in display order (FR-003, FR-010). */
export const GET = route(
  { api: "API-004", query: categoryTypeQuerySchema, cache: "catalogue" },
  async ({ query }) =>
    Response.json(publicCategoryListSchema.parse({ items: await listActiveCategories(query.type) })),
);
