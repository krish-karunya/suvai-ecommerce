import { Types, type Error as MongooseError } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  ALL_MODELS,
  CustomerModel,
  DishModel,
  OrderModel,
  ProductModel,
  RecipeModel,
  ShopSettingsModel,
  StockMovementModel,
  VariantModel,
} from "@/server/db/models";

const id = () => new Types.ObjectId();

/** Paths of the fields a document fails on. */
async function problemsOf(document: { validate: () => Promise<unknown> }): Promise<string[]> {
  try {
    await document.validate();
    return [];
  } catch (error) {
    return Object.keys((error as MongooseError.ValidationError).errors).sort();
  }
}

describe("collections (database §1.1)", () => {
  it("has the 18 designed collections", () => {
    expect(ALL_MODELS.map((model) => model.collection.name).sort()).toEqual([
      "admin_users",
      "ai_draft_logs",
      "audit_logs",
      "auth_sessions",
      "blocked_mobiles",
      "categories",
      "counters",
      "customers",
      "delivery_areas",
      "dishes",
      "ingredients",
      "orders",
      "products",
      "rate_limits",
      "recipes",
      "shop_settings",
      "stock_movements",
      "variants",
    ]);
  });

  it("refuses fields that are not in the design", () => {
    expect(() => new ProductModel({ name: "Onion", colour: "red" })).toThrow(/colour/);
  });
});

describe("product", () => {
  it("works out the search words, slug and lower-case name", async () => {
    const product = new ProductModel({
      name: " Toor  Dal",
      categoryId: id(),
      aliases: ["thuvaram paruppu", "துவரம் பருப்பு"],
    });
    expect(await problemsOf(product)).toEqual([]);
    expect(product).toMatchObject({ nameLower: "toor dal", slug: "toor-dal" });
    expect([...product.searchTokens]).toEqual(["toor", "dal", "thuvaram", "paruppu", "துவரம்", "பருப்பு"]);
  });
});

describe("variant (FR-028, BR-023)", () => {
  const base = { productId: id(), sku: "TEST-1", pricePaise: 14_500 };
  const loose = { sellUnit: "kg", minQty: 250, stepQty: 250, maxQty: 5000 };

  it("names a pack and counts it in packs", async () => {
    const variant = new VariantModel({ ...base, kind: "PACK", pack: { size: 1000, unit: "g" } });
    expect(await problemsOf(variant)).toEqual([]);
    expect(variant).toMatchObject({ label: "1 kg", stockUnit: "pack", stockOnHand: 0 });
  });

  it("names a loose item and counts it in grams", async () => {
    const variant = new VariantModel({ ...base, kind: "LOOSE", loose });
    expect(await problemsOf(variant)).toEqual([]);
    expect(variant).toMatchObject({ label: "Loose · per kg", stockUnit: "g" });
  });

  it.each([
    ["no settings for its kind", { kind: "PACK" }, "kind"],
    ["settings of the other kind", { kind: "PACK", loose }, "kind"],
    ["a step that doesn't fit", { kind: "LOOSE", loose: { ...loose, stepQty: 300 } }, "loose.stepQty"],
    ["a minimum above the maximum", { kind: "LOOSE", loose: { ...loose, minQty: 6000 } }, "loose.maxQty"],
    ["a price of 0", { kind: "LOOSE", loose, pricePaise: 0 }, "pricePaise"],
    ["part of a paisa", { kind: "LOOSE", loose, pricePaise: 10.5 }, "pricePaise"],
    ["a price above ₹1,00,000", { kind: "LOOSE", loose, pricePaise: 1_00_00_001 }, "pricePaise"],
    ["more reserved than on hand", { kind: "LOOSE", loose, stockReserved: 1 }, "stockReserved"],
  ])("refuses %s", async (_case, fields, problem) => {
    expect(await problemsOf(new VariantModel({ ...base, ...fields }))).toContain(problem);
  });
});

describe("stock movement (BR-018, BR-022)", () => {
  const base = { variantId: id(), onHandAfter: 1, reservedAfter: 0, actor: { type: "ADMIN", id: id() } };

  it("needs a reason for a manual change and an order for an order change", async () => {
    expect(await problemsOf(new StockMovementModel({ ...base, type: "WRITE_OFF", quantity: -1 }))).toEqual([
      "reason",
    ]);
    expect(await problemsOf(new StockMovementModel({ ...base, type: "SOLD", quantity: -1 }))).toEqual([
      "eventKey",
    ]);
    expect(
      await problemsOf(new StockMovementModel({ ...base, type: "RECEIVED", quantity: 0, reason: "New" })),
    ).toEqual(["quantity"]);
  });
});

describe("dish (BR-037, FR-033)", () => {
  const base = { name: "Idli", mealTypes: ["BREAKFAST"] };

  it("starts as an unavailable vegetarian draft", async () => {
    const dish = new DishModel(base);
    expect(await problemsOf(dish)).toEqual([]);
    expect(dish).toMatchObject({ status: "DRAFT", isVeg: true, availability: { available: false } });
  });

  it("can't be published without a recipe, or when it isn't vegetarian", async () => {
    expect(await problemsOf(new DishModel({ ...base, status: "PUBLISHED", isVeg: false }))).toEqual([
      "isVeg",
      "publishedRecipeId",
    ]);
  });

  it("needs at least one meal", async () => {
    expect(await problemsOf(new DishModel({ name: "Idli", mealTypes: [] }))).toEqual(["mealTypes"]);
  });
});

describe("recipe (BR-001, FR-035)", () => {
  const base = {
    dishId: id(),
    version: 1,
    source: "MANUAL",
    baseServings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    createdBy: id(),
  };
  const line = { lineId: "a", ingredientId: id() };
  const steps = [{ order: 1, text: "Soak the rice." }];

  it("may be saved half finished as a draft", async () => {
    expect(
      await problemsOf(new RecipeModel({ ...base, ingredients: [{ ...line, quantity: 0, unit: "g" }] })),
    ).toEqual([]);
  });

  it("must be complete before it is approved", async () => {
    expect(await problemsOf(new RecipeModel({ ...base, status: "APPROVED" }))).toEqual([
      "ingredients",
      "steps",
    ]);
    expect(
      await problemsOf(
        new RecipeModel({ ...base, status: "APPROVED", steps, ingredients: [{ ...line, quantity: 0 }] }),
      ),
    ).toEqual(["ingredients.0.quantity", "ingredients.0.unit"]);
  });

  it("needs no quantity for an ingredient to taste", async () => {
    const recipe = new RecipeModel({
      ...base,
      status: "APPROVED",
      steps,
      ingredients: [{ ...line, toTaste: true }],
    });
    expect(await problemsOf(recipe)).toEqual([]);
  });
});

describe("shop settings (FR-024, P-18)", () => {
  const week = (changes = {}) =>
    [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "08:00", close: "21:00", ...changes }));

  it("starts with the PRD defaults", async () => {
    const settings = new ShopSettingsModel({ weeklyHours: week(), sameDayCutoff: "18:00" });
    expect(await problemsOf(settings)).toEqual([]);
    expect(settings).toMatchObject({
      _id: "shop",
      displayName: "SUVAI",
      minOrderPaise: 0,
      maxPacksPerVariant: 10,
      firstOrderCapPaise: 1_00_000,
      maxOrdersPerMobilePerDay: 3,
      chargeMode: "FIXED",
      policyVersion: 1,
    });
  });

  it("refuses a closing time before opening, and a week with a day missing", async () => {
    const early = new ShopSettingsModel({ weeklyHours: week({ close: "07:00" }), sameDayCutoff: "18:00" });
    expect(await problemsOf(early)).toContain("weeklyHours.0.close");
    const short = new ShopSettingsModel({ weeklyHours: week().slice(1), sameDayCutoff: "18:00" });
    expect(await problemsOf(short)).toEqual(["weeklyHours"]);
  });
});

describe("customer (P-50, BR-033)", () => {
  const address = (isDefault: boolean) => ({
    label: "HOME",
    deliveryAreaId: id(),
    line: "12, 3rd Street",
    landmark: "Near temple",
    isDefault,
  });
  const base = {
    name: "Test Customer",
    mobile: "+919000000000",
    consent: { policyVersion: 1, acceptedAt: new Date() },
  };

  it.each([
    ["no address", [], []],
    ["one default address", [address(true), address(false)], []],
    ["no default", [address(false)], ["addresses"]],
    ["two defaults", [address(true), address(true)], ["addresses"]],
    ["six addresses", [address(true), ...Array.from({ length: 5 }, () => address(false))], ["addresses"]],
  ])("with %s", async (_case, addresses, problems) => {
    expect(await problemsOf(new CustomerModel({ ...base, addresses }))).toEqual(problems);
  });

  it.each(["9000000000", "+915000000000", "+9190000"])("refuses the mobile %s", async (mobile) => {
    expect(await problemsOf(new CustomerModel({ ...base, mobile }))).toEqual(["mobile"]);
  });
});

describe("order (BR-034)", () => {
  it("adds up: total = subtotal + delivery", async () => {
    const order = new OrderModel({ subtotalPaise: 48_000, deliveryChargePaise: 3000, totalPaise: 50_000 });
    expect(await problemsOf(order)).toContain("totalPaise");
    order.totalPaise = 51_000;
    expect(await problemsOf(order)).not.toContain("totalPaise");
  });
});
