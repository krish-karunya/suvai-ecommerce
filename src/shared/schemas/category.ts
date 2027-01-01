import { z } from "zod";

import { CATEGORY_TYPES } from "@/shared/enums";

/**
 * Product and dish categories (FR-027; API-004, API-050 to API-053). Shared by the A09
 * screen and the server, which checks the same rules again.
 */

const objectId = z.string().regex(/^[0-9a-f]{24}$/, "Not a valid ID");

export type CategoryType = (typeof CATEGORY_TYPES)[number];
export const categoryTypeSchema = z.enum(CATEGORY_TYPES, "Choose product or dish categories");

/** Far more than a shop needs; keeps the number box sensible. */
export const MAX_DISPLAY_ORDER = 999;

const fields = {
  name: z.string().trim().min(2, "Enter a name (2–60 characters)").max(60, "Use 60 characters or fewer"),
  displayOrder: z
    .number("Enter a number")
    .int("Use a whole number")
    .min(0, "0 or more")
    .max(MAX_DISPLAY_ORDER, `Up to ${String(MAX_DISPLAY_ORDER)}`),
  /** Images come with Cloudinary uploads in TASK-013 (DEC-76); until then only "none". */
  imagePublicId: z.null(),
  active: z.boolean(),
};

export const categoryTypeQuerySchema = z.strictObject({ type: categoryTypeSchema });

/** API-051. */
export const categoryInputSchema = z.strictObject({
  type: categoryTypeSchema,
  name: fields.name,
  displayOrder: fields.displayOrder,
  imagePublicId: fields.imagePublicId.optional(),
  active: fields.active,
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** The add / edit form: the type comes from the tab. */
export const categoryFormSchema = categoryInputSchema.omit({ type: true, imagePublicId: true });
export type CategoryFormInput = z.input<typeof categoryFormSchema>;
export type CategoryFormValues = z.output<typeof categoryFormSchema>;

/** API-052. A category keeps its type. */
export const categoryUpdateSchema = z
  .strictObject({
    name: fields.name.optional(),
    displayOrder: fields.displayOrder.optional(),
    imagePublicId: fields.imagePublicId.optional(),
    active: fields.active.optional(),
    version: z.number().int().min(0),
  })
  .refine(
    (update) => Object.entries(update).some(([key, value]) => key !== "version" && value !== undefined),
    "Change at least one field",
  );
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;

export const categoryIdParamsSchema = z.strictObject({ id: objectId });

/** What uses a category: products for product categories, dishes for dish categories. */
const itemCountsSchema = z.strictObject({
  /** Active products, or published dishes: what customers can see. */
  active: z.number().int().min(0),
  /** Inactive products, or dishes that are drafts or hidden. */
  inactive: z.number().int().min(0),
});
export type ItemCounts = z.infer<typeof itemCountsSchema>;

/** API-050 item. */
export const adminCategorySchema = z.strictObject({
  id: z.string(),
  type: categoryTypeSchema,
  name: z.string(),
  slug: z.string(),
  displayOrder: z.number().int(),
  imageUrl: z.string().nullable(),
  active: z.boolean(),
  items: itemCountsSchema,
  version: z.number().int(),
});
export type AdminCategory = z.infer<typeof adminCategorySchema>;

export const adminCategoryListSchema = z.strictObject({ items: z.array(adminCategorySchema) });

/** API-004 item: active categories only, in display order. */
export const publicCategorySchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  imageUrl: z.string().nullable(),
});
export type PublicCategory = z.infer<typeof publicCategorySchema>;

export const publicCategoryListSchema = z.strictObject({ items: z.array(publicCategorySchema) });

// --- Messages shared by the server and the screen ---------------------------------------

function plural(count: number, one: string, many: string): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}

/**
 * Why a category can't be deleted (FR-027 AC-1, DEC-77), or null when nothing uses it.
 * Anything that uses it blocks the delete, so no product or dish is left without one.
 */
export function deleteRefusal(type: CategoryType, { active, inactive }: ItemCounts): string | null {
  if (type === "PRODUCT") {
    if (active > 0) {
      return `Move or deactivate its ${plural(active, "product", "products")} first`;
    }
    if (inactive > 0) {
      return `Move its ${plural(inactive, "inactive product", "inactive products")} to another category first, or switch the category off`;
    }
    return null;
  }
  if (active > 0) {
    return `Remove it from its ${plural(active, "published dish", "published dishes")} first`;
  }
  if (inactive > 0) {
    return `Remove it from its ${plural(inactive, "unpublished dish", "unpublished dishes")} first, or switch the category off`;
  }
  return null;
}

/** "38 products · 2 off", "7 dishes", "No products yet". */
export function itemCountText(type: CategoryType, { active, inactive }: ItemCounts): string {
  const total = active + inactive;
  const [one, many] = type === "PRODUCT" ? (["product", "products"] as const) : (["dish", "dishes"] as const);
  if (total === 0) {
    return `No ${many} yet`;
  }
  const main = plural(total, one, many);
  if (inactive === 0) {
    return main;
  }
  return `${main} · ${String(inactive)} ${type === "PRODUCT" ? "off" : "not published"}`;
}

export const DUPLICATE_CATEGORY = "There is already a category with this name";
