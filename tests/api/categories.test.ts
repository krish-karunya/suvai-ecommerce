import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import { POST as login } from "@/../app/api/admin/auth/login/route";
import { DELETE as deleteCategory, PATCH as updateCategory } from "@/../app/api/admin/categories/[id]/route";
import { GET as listCategories, POST as addCategory } from "@/../app/api/admin/categories/route";
import { GET as readCategories } from "@/../app/api/categories/route";
import { hashPassword } from "@/server/auth/passwords";
import { AdminUserModel, CategoryModel, DishModel, ProductModel } from "@/server/db/models";
import {
  adminCategoryListSchema,
  adminCategorySchema,
  publicCategoryListSchema,
  type AdminCategory,
} from "@/shared/schemas/category";
import { errorBodySchema } from "@/shared/schemas/error";

import { Browser, codeOf } from "./browser";
import { setUpTestDatabase } from "./database";

setUpTestDatabase("categories");

const PASSWORD = "sundal-and-murukku";
const passwordHash = await hashPassword(PASSWORD);

let owner: Browser;

const errorOf = (body: unknown) => errorBodySchema.parse(body).error;

beforeEach(async () => {
  await AdminUserModel.create({ loginId: "owner", name: "Owner", passwordHash, mustChangePassword: false });
  owner = new Browser();
  await owner.call(login, "POST", { loginId: "owner", password: PASSWORD });
});

async function add(input: Partial<{ type: string; name: string; displayOrder: number; active: boolean }>) {
  const answer = await owner.call(addCategory, "POST", {
    type: "PRODUCT",
    name: "Vegetables",
    displayOrder: 0,
    active: true,
    ...input,
  });
  return { ...answer, category: answer.status === 201 ? adminCategorySchema.parse(answer.body) : undefined };
}

async function list(type: "PRODUCT" | "DISH"): Promise<AdminCategory[]> {
  const answer = await owner.call(listCategories, "GET", undefined, {}, `/api/admin/categories?type=${type}`);
  return adminCategoryListSchema.parse(answer.body).items;
}

const update = (category: AdminCategory, changes: object) =>
  owner.call(updateCategory, "PATCH", { version: category.version, ...changes }, { id: category.id });

describe("API-050 and API-051: listing and adding (FR-027)", () => {
  it("needs an admin", async () => {
    const answer = await new Browser().call(
      listCategories,
      "GET",
      undefined,
      {},
      "/api/admin/categories?type=PRODUCT",
    );
    expect(codeOf(answer.body)).toBe("UNAUTHENTICATED");
  });

  it("adds categories and lists them by display order, then A–Z", async () => {
    const { status, category } = await add({ name: "Spices", displayOrder: 2 });
    expect(status).toBe(201);
    expect(category).toMatchObject({
      type: "PRODUCT",
      name: "Spices",
      slug: "spices",
      imageUrl: null,
      items: { active: 0, inactive: 0 },
      version: 0,
    });
    await add({ name: "Vegetables", displayOrder: 0 });
    await add({ name: "Dals & Pulses", displayOrder: 2 });
    expect((await list("PRODUCT")).map(({ name, slug }) => [name, slug])).toEqual([
      ["Vegetables", "vegetables"],
      ["Dals & Pulses", "dals-pulses"],
      ["Spices", "spices"],
    ]);
    expect(await list("DISH")).toEqual([]);
  });

  it("keeps names unique within a type, in any mix of capitals", async () => {
    await add({ name: "Vegetables" });
    const duplicate = await add({ name: " vegetables " });
    expect(duplicate.status).toBe(409);
    expect(errorOf(duplicate.body)).toMatchObject({
      code: "DUPLICATE",
      fields: { name: "There is already a category with this name" },
    });
    // The same name is fine for the other type.
    expect((await add({ type: "DISH", name: "Vegetables" })).status).toBe(201);
  });

  it("gives names with the same address part their own one", async () => {
    await add({ name: "Rice & Flour" });
    const { category } = await add({ name: "Rice Flour" });
    expect(category?.slug).toBe("rice-flour-2");
  });

  it("counts what uses each category: visible items and the rest", async () => {
    const { category: vegetables } = await add({ name: "Vegetables" });
    const { category: southIndian } = await add({ type: "DISH", name: "South Indian" });
    const categoryId = new Types.ObjectId(vegetables!.id);
    await ProductModel.create([
      { name: "Tomato", categoryId },
      { name: "Onion", categoryId },
      { name: "Drumstick", categoryId, active: false },
    ]);
    const dishCategoryIds = [new Types.ObjectId(southIndian!.id)];
    // Stored straight away: a real dish needs a recipe and meals, which don't matter here.
    await DishModel.collection.insertMany([
      { name: "Idli", nameLower: "idli", slug: "idli", status: "PUBLISHED", dishCategoryIds },
      { name: "Pongal", nameLower: "pongal", slug: "pongal", status: "DRAFT", dishCategoryIds },
    ]);
    expect((await list("PRODUCT"))[0]?.items).toEqual({ active: 2, inactive: 1 });
    expect((await list("DISH"))[0]?.items).toEqual({ active: 1, inactive: 1 });
  });
});

describe("API-052: changing a category", () => {
  it("renames it with a new address part, reorders and switches it off", async () => {
    const { category } = await add({ name: "Veg" });
    const renamed = adminCategorySchema.parse(
      (await update(category!, { name: "Vegetables", displayOrder: 4 })).body,
    );
    expect(renamed).toMatchObject({ name: "Vegetables", slug: "vegetables", displayOrder: 4, version: 1 });
    const off = adminCategorySchema.parse((await update(renamed, { active: false })).body);
    expect(off).toMatchObject({ active: false, version: 2 });
  });

  it("refuses a change made from an older version", async () => {
    const { category } = await add({ name: "Vegetables" });
    await update(category!, { displayOrder: 1 });
    const stale = await update(category!, { displayOrder: 2 });
    expect(stale.status).toBe(409);
    expect(codeOf(stale.body)).toBe("CONFLICT");
  });

  it("refuses a name another category of the type has", async () => {
    await add({ name: "Vegetables" });
    const { category } = await add({ name: "Fruits" });
    const answer = await update(category!, { name: "VEGETABLES" });
    expect(codeOf(answer.body)).toBe("DUPLICATE");
  });

  it("answers 404 for a category that doesn't exist", async () => {
    const answer = await owner.call(
      updateCategory,
      "PATCH",
      { version: 0, active: false },
      { id: new Types.ObjectId().toHexString() },
    );
    expect(answer.status).toBe(404);
  });
});

describe("API-053: deleting a category (FR-027 AC-1, DEC-77)", () => {
  it("AC-1: refuses while active products use it", async () => {
    const { category } = await add({ name: "Fruits" });
    const categoryId = new Types.ObjectId(category!.id);
    await ProductModel.create([
      { name: "Banana", categoryId },
      { name: "Apple", categoryId },
      { name: "Mango", categoryId },
    ]);
    const answer = await owner.call(deleteCategory, "DELETE", undefined, { id: category!.id });
    expect(answer.status).toBe(409);
    expect(errorOf(answer.body)).toMatchObject({
      code: "IN_USE",
      message: "Move or deactivate its 3 products first",
    });
  });

  it("refuses while only inactive products or unpublished dishes use it", async () => {
    const { category: fruits } = await add({ name: "Fruits" });
    await ProductModel.create({ name: "Banana", categoryId: new Types.ObjectId(fruits!.id), active: false });
    const products = await owner.call(deleteCategory, "DELETE", undefined, { id: fruits!.id });
    expect(errorOf(products.body).message).toBe(
      "Move its 1 inactive product to another category first, or switch the category off",
    );

    const { category: kerala } = await add({ type: "DISH", name: "Kerala" });
    await DishModel.collection.insertOne({
      name: "Avial",
      nameLower: "avial",
      slug: "avial",
      status: "HIDDEN",
      dishCategoryIds: [new Types.ObjectId(kerala!.id)],
    });
    const dishes = await owner.call(deleteCategory, "DELETE", undefined, { id: kerala!.id });
    expect(errorOf(dishes.body).message).toBe(
      "Remove it from its 1 unpublished dish first, or switch the category off",
    );
  });

  it("deletes a category nothing uses", async () => {
    const { category } = await add({ name: "Snacks" });
    expect((await owner.call(deleteCategory, "DELETE", undefined, { id: category!.id })).status).toBe(204);
    expect(await CategoryModel.countDocuments()).toBe(0);
  });
});

describe("API-004: what customers see (FR-003, FR-010, DEC-78)", () => {
  it("lists active categories of one type in display order", async () => {
    await add({ name: "Spices", displayOrder: 1 });
    await add({ name: "Vegetables", displayOrder: 0 });
    const { category: dairy } = await add({ name: "Dairy", displayOrder: 2 });
    await update(dairy!, { active: false });
    await add({ type: "DISH", name: "South Indian" });

    const answer = await new Browser().call(
      readCategories,
      "GET",
      undefined,
      {},
      "/api/categories?type=PRODUCT",
    );
    expect(answer.response.headers.get("Cache-Control")).toContain("public");
    const { items } = publicCategoryListSchema.parse(answer.body);
    expect(items.map(({ name, slug, imageUrl }) => [name, slug, imageUrl])).toEqual([
      ["Vegetables", "vegetables", null],
      ["Spices", "spices", null],
    ]);
  });

  it("needs the type", async () => {
    const answer = await new Browser().call(
      readCategories,
      "GET",
      undefined,
      {},
      "/api/categories?type=FRUIT",
    );
    expect(answer.status).toBe(400);
  });
});
