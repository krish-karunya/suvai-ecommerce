import { Error as MongooseError, type Types } from "mongoose";

import { connectToDatabase } from "@/server/db/connect";
import { CategoryModel } from "@/server/db/models/category";
import { DishModel } from "@/server/db/models/dish";
import { ProductModel } from "@/server/db/models/product";
import { isDuplicateKeyError } from "@/server/describe-error";
import { AppError } from "@/server/errors";
import {
  deleteRefusal,
  DUPLICATE_CATEGORY,
  type AdminCategory,
  type CategoryInput,
  type CategoryType,
  type CategoryUpdate,
  type ItemCounts,
  type PublicCategory,
} from "@/shared/schemas/category";
import { slugify } from "@/shared/text";

/** Product and dish categories (FR-027; API-004, API-050 to API-053). */

const NOT_FOUND = "This category no longer exists";
const FALLBACK_SLUG = "category";
/** A–Z where the display order is the same. */
const ORDER = { displayOrder: 1, nameLower: 1 } as const;

interface StoredCategory {
  _id: Types.ObjectId;
  type: CategoryType;
  name: string;
  slug: string;
  displayOrder: number;
  active: boolean;
  __v?: number;
}

const NO_ITEMS: ItemCounts = { active: 0, inactive: 0 };

function toAdmin(category: StoredCategory, items: ItemCounts): AdminCategory {
  return {
    id: String(category._id),
    type: category.type,
    name: category.name,
    slug: category.slug,
    displayOrder: category.displayOrder,
    // Images arrive with the Cloudinary uploads of TASK-013 (DEC-76).
    imageUrl: null,
    active: category.active,
    items,
    version: category.__v ?? 0,
  };
}

/** How many products, or dishes, use each category: visible ones and the rest. */
async function itemCounts(type: CategoryType, ids: Types.ObjectId[]): Promise<Map<string, ItemCounts>> {
  const rows =
    type === "PRODUCT"
      ? await ProductModel.aggregate<{ _id: Types.ObjectId; active: number; inactive: number }>([
          { $match: { categoryId: { $in: ids } } },
          {
            $group: {
              _id: "$categoryId",
              active: { $sum: { $cond: ["$active", 1, 0] } },
              inactive: { $sum: { $cond: ["$active", 0, 1] } },
            },
          },
        ])
      : await DishModel.aggregate<{ _id: Types.ObjectId; active: number; inactive: number }>([
          { $match: { dishCategoryIds: { $in: ids } } },
          { $unwind: "$dishCategoryIds" },
          { $match: { dishCategoryIds: { $in: ids } } },
          {
            $group: {
              _id: "$dishCategoryIds",
              active: { $sum: { $cond: [{ $eq: ["$status", "PUBLISHED"] }, 1, 0] } },
              inactive: { $sum: { $cond: [{ $eq: ["$status", "PUBLISHED"] }, 0, 1] } },
            },
          },
        ]);
  return new Map(rows.map(({ _id, active, inactive }) => [String(_id), { active, inactive }]));
}

/** API-050: every category of one type, with what uses it. */
export async function listCategories(type: CategoryType): Promise<AdminCategory[]> {
  await connectToDatabase();
  const categories = await CategoryModel.find({ type }).sort(ORDER).lean<StoredCategory[]>();
  const counts = await itemCounts(
    type,
    categories.map(({ _id }) => _id),
  );
  return categories.map((category) => toAdmin(category, counts.get(String(category._id)) ?? NO_ITEMS));
}

/**
 * API-004: the categories customers see. Switching one off hides the category only; its
 * products and dishes stay in search and in grocery lists (DEC-78).
 */
export async function listActiveCategories(type: CategoryType): Promise<PublicCategory[]> {
  await connectToDatabase();
  const categories = await CategoryModel.find({ type, active: true }, { name: 1, slug: 1 })
    .sort(ORDER)
    .lean<Pick<StoredCategory, "_id" | "name" | "slug">[]>();
  return categories.map(({ _id, name, slug }) => ({ id: String(_id), name, slug, imageUrl: null }));
}

/** The name's address part; "-2", "-3"… when another category of the type has it. */
async function freeSlug(type: CategoryType, name: string, exceptId?: Types.ObjectId): Promise<string> {
  const base = slugify(name) || FALLBACK_SLUG;
  const taken = new Set(
    (
      await CategoryModel.find(
        {
          type,
          slug: { $regex: `^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(-\\d+)?$` },
          ...(exceptId && { _id: { $ne: exceptId } }),
        },
        { slug: 1 },
      ).lean()
    ).map(({ slug }) => slug),
  );
  let slug = base;
  for (let suffix = 2; taken.has(slug); suffix += 1) {
    slug = `${base}-${String(suffix)}`;
  }
  return slug;
}

async function save(category: InstanceType<typeof CategoryModel>): Promise<void> {
  try {
    await category.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("DUPLICATE", { message: DUPLICATE_CATEGORY, fields: { name: DUPLICATE_CATEGORY } });
    }
    if (error instanceof MongooseError.VersionError) {
      throw new AppError("CONFLICT");
    }
    throw error;
  }
}

/** API-051. Names are unique within their type (FR-027). */
export async function createCategory({
  type,
  name,
  displayOrder,
  active,
}: CategoryInput): Promise<AdminCategory> {
  await connectToDatabase();
  const category = new CategoryModel({
    type,
    name,
    displayOrder,
    active,
    slug: await freeSlug(type, name),
  });
  await save(category);
  return toAdmin(category.toObject<StoredCategory>(), NO_ITEMS);
}

async function findCategory(id: string): Promise<InstanceType<typeof CategoryModel>> {
  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new AppError("NOT_FOUND", { message: NOT_FOUND });
  }
  return category;
}

/**
 * API-052. A new name also gives a new address part, so links read like the name; the
 * shop isn't live yet, so no saved links break.
 */
export async function updateCategory(
  id: string,
  { version, name, displayOrder, active }: CategoryUpdate,
): Promise<AdminCategory> {
  await connectToDatabase();
  const category = await findCategory(id);
  if (category.__v !== version) {
    throw new AppError("CONFLICT", {
      details: { current: toAdmin(category.toObject<StoredCategory>(), NO_ITEMS) },
    });
  }
  if (name !== undefined && name !== category.name) {
    category.name = name;
    category.slug = await freeSlug(category.type, name, category._id);
  }
  if (displayOrder !== undefined) {
    category.displayOrder = displayOrder;
  }
  if (active !== undefined) {
    category.active = active;
  }
  // Mongoose counts versions for arrays only; every edit of a category counts here.
  category.increment();
  await save(category);
  const counts = await itemCounts(category.type, [category._id]);
  return toAdmin(category.toObject<StoredCategory>(), counts.get(id) ?? NO_ITEMS);
}

/**
 * API-053: only while no product or dish uses it, active or not (FR-027 AC-1, DEC-77).
 * Otherwise it can be switched off instead.
 */
export async function deleteCategory(id: string): Promise<void> {
  await connectToDatabase();
  const category = await findCategory(id);
  const counts = (await itemCounts(category.type, [category._id])).get(id) ?? NO_ITEMS;
  const refusal = deleteRefusal(category.type, counts);
  if (refusal !== null) {
    throw new AppError("IN_USE", { message: refusal, details: { ...counts } });
  }
  const { deletedCount } = await CategoryModel.deleteOne({ _id: category._id });
  if (deletedCount === 0) {
    throw new AppError("NOT_FOUND", { message: NOT_FOUND });
  }
}
