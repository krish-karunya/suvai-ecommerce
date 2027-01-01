import { randomUUID } from "node:crypto";

import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import { mergeNeeds } from "@/domain/merge";
import { choosePack, type PackOption } from "@/domain/pack-choice";
import { scaleAmount } from "@/domain/scaling";
import type { IngredientUnits } from "@/domain/units";
import { isCorrectPassword } from "@/server/auth/passwords";
import {
  ALL_MODELS,
  AuditLogModel,
  CategoryModel,
  CustomerModel,
  DeliveryAreaModel,
  DishModel,
  IngredientModel,
  OrderModel,
  ProductModel,
  RecipeModel,
  ShopSettingsModel,
  StockMovementModel,
  VariantModel,
} from "@/server/db/models";
import { countDemoData, DemoDataInUseError, removeDemoData } from "@/server/services/demo-data";

import { setUpTestDatabase } from "./database";
import { initSettings } from "../../scripts/lib/init-settings";
import { seedDemoData } from "../../scripts/lib/seed-demo";

setUpTestDatabase("demo");

const MAX_PACKS = 10;

/** Every document in the database except the settings and the audit trail. */
async function countRecords(): Promise<number> {
  const counts = await Promise.all(
    ALL_MODELS.filter((model) => model.modelName !== "ShopSettings" && model.modelName !== "AuditLog").map(
      (model) => model.collection.countDocuments(),
    ),
  );
  return counts.reduce((sum, count) => sum + count, 0);
}

async function addRealProducts(categoryId: Types.ObjectId): Promise<void> {
  for (const name of ["Real Rice", "Real Dal", "Real Salt"]) {
    const product = await ProductModel.create({ name, categoryId });
    await VariantModel.create({
      productId: product._id,
      sku: name.toUpperCase().replace(" ", "-"),
      kind: "PACK",
      pack: { size: 500, unit: "g" },
      pricePaise: 5000,
      stockOnHand: 10,
    });
  }
}

const SYSTEM = { type: "SYSTEM" } as const;

describe("shop settings (database §9.1)", () => {
  it("start with the PRD defaults, and are never overwritten", async () => {
    expect(await initSettings()).toBe(true);
    const settings = await ShopSettingsModel.findById("shop").orFail();
    expect(settings).toMatchObject({
      chargeMode: "FIXED",
      minOrderPaise: 0,
      maxPacksPerVariant: 10,
      firstOrderCapPaise: 1_00_000,
      maxOrdersPerMobilePerDay: 3,
      policyVersion: 1,
    });
    expect(settings.freeDeliveryThresholdPaise).toBeUndefined();

    settings.sameDayCutoff = "17:00";
    await settings.save();
    expect(await initSettings()).toBe(false);
    expect((await ShopSettingsModel.findById("shop").orFail()).sameDayCutoff).toBe("17:00");
  });
});

describe("loading demo data (FR-045)", () => {
  beforeEach(async () => {
    await seedDemoData();
  });

  it("AC-1: all 15 dishes are published and available", async () => {
    expect(await DishModel.countDocuments({ status: "PUBLISHED", "availability.available": true })).toBe(15);
  });

  it("AC-1: every dish gives a grocery list with a pack for each line", async () => {
    const ingredients = new Map(
      (await IngredientModel.find().lean()).map((ingredient) => [String(ingredient._id), ingredient]),
    );
    const variants = await VariantModel.find().lean();
    const unitsOf = (id: string): IngredientUnits => ingredients.get(id)!;

    for (const recipe of await RecipeModel.find({ status: "PUBLISHED" }).lean()) {
      const servings = { servings: 6, baseServings: recipe.baseServings };
      const needs = mergeNeeds(
        recipe.ingredients.map((line) => ({
          ingredientId: String(line.ingredientId),
          planEntryId: "dish",
          essential: line.essential,
          amount: line.toTaste
            ? null
            : scaleAmount({ quantity: line.quantity!, unit: line.unit! }, line.scaling, servings),
        })),
        unitsOf,
      );
      for (const line of needs) {
        const ingredient = ingredients.get(line.ingredientId)!;
        const options = variants
          .filter(({ productId }) => productId.equals(ingredient.mapping.primaryProductId))
          .map(
            (variant) =>
              ({
                id: String(variant._id),
                pricePaise: variant.pricePaise,
                available: variant.stockOnHand - variant.stockReserved,
                kind: variant.kind,
                ...variant.pack,
                ...variant.loose,
              }) as PackOption,
          );
        expect(choosePack(line.amounts, options, ingredient, MAX_PACKS), ingredient.name).toMatchObject({
          checkQuantity: false,
          belowRequirement: false,
        });
      }
    }
  });

  it("marks every record as demo, and records where its stock came from", async () => {
    for (const model of [
      CategoryModel,
      ProductModel,
      VariantModel,
      IngredientModel,
      DishModel,
      RecipeModel,
      DeliveryAreaModel,
      StockMovementModel,
    ]) {
      expect(await model.collection.countDocuments({ isDemo: { $ne: true } }), model.modelName).toBe(0);
    }
    const inStock = await VariantModel.countDocuments({ stockOnHand: { $gt: 0 } });
    expect(await StockMovementModel.countDocuments({ type: "RECEIVED" })).toBe(inStock);
  });

  it("fills in the fields that the models work out", async () => {
    expect(await ProductModel.findOne({ searchTokens: "துவரம்" }).lean()).toMatchObject({
      name: "Toor Dal",
      slug: "toor-dal",
    });
    expect(await VariantModel.findOne({ sku: "DEMO-TOOR-DAL-1000G" }).lean()).toMatchObject({
      label: "1 kg",
      stockUnit: "pack",
      pricePaise: 15_000,
    });
  });

  it("refuses a second time and keeps what is there", async () => {
    const before = await countRecords();
    await expect(seedDemoData()).rejects.toThrow("already loaded");
    expect(await countRecords()).toBe(before);
  });
});

it("loads nothing when a part clashes with a real record", async () => {
  await DeliveryAreaModel.create({ name: "Gandhi Nagar", chargePaise: 1000 });
  await expect(seedDemoData()).rejects.toThrow();
  expect(await countRecords()).toBe(1);
  expect(await ShopSettingsModel.countDocuments()).toBe(0);
});

it("adds two customers who can log in with the password it returns", async () => {
  const { customerPassword } = await seedDemoData();
  const customers = await CustomerModel.find({ isDemo: true }).select("+passwordHash").lean();
  expect(customers).toHaveLength(2);
  for (const { passwordHash, addresses } of customers) {
    expect(await isCorrectPassword(passwordHash!, customerPassword)).toBe(true);
    expect(await DeliveryAreaModel.exists({ _id: addresses[0]!.deliveryAreaId })).not.toBeNull();
  }
});

describe("removing demo data (FR-045, BR-039)", () => {
  /** An order for demo goods, placed while testing with a real account. */
  async function placeTestOrder(extraVariantId?: Types.ObjectId): Promise<void> {
    const variant = await VariantModel.findOne({ sku: "DEMO-SUGAR-1000G" }).orFail();
    const area = await DeliveryAreaModel.findOne().orFail();
    const line = (variantId: Types.ObjectId, lineNo: number) => ({
      lineNo,
      productId: variant.productId,
      variantId,
      productName: "Sugar",
      variantLabel: "1 kg",
      kind: "PACK" as const,
      stockUnit: "pack" as const,
      quantity: 1,
      unitPricePaise: 4600,
      amountPaise: 4600,
      source: "MANUAL" as const,
    });
    const lines = [line(variant._id, 1), ...(extraVariantId ? [line(extraVariantId, 2)] : [])];
    const subtotalPaise = lines.length * 4600;
    await OrderModel.create({
      orderNumber: "270101-0001",
      trackingToken: "a".repeat(22),
      customerId: new Types.ObjectId(),
      idempotencyKey: randomUUID(),
      customerSnapshot: { name: "Test", mobile: "+919876543210" },
      addressSnapshot: { deliveryAreaId: area._id, areaName: area.name, line: "1, Street", landmark: "Park" },
      lines,
      subtotalPaise,
      deliveryChargePaise: 0,
      totalPaise: subtotalPaise,
      expectedDelivery: { text: "Today", from: new Date() },
      isFirstOrder: true,
      placedAt: new Date(),
      statusHistory: [{ to: "PLACED", at: new Date(), actor: { type: "CUSTOMER" } }],
    });
  }

  it("AC-2: takes out every demo record and leaves 3 real products unchanged", async () => {
    const category = await CategoryModel.create({ type: "PRODUCT", name: "My Groceries" });
    await addRealProducts(category._id);
    const before = await countRecords();
    const real = () =>
      Promise.all([ProductModel.find({ isDemo: false }).lean(), VariantModel.find({ isDemo: false }).lean()]);
    const realBefore = await real();

    await seedDemoData();
    await placeTestOrder();
    // A pack size that the admin added to a demo product belongs to the demo data as well.
    const salt = await ProductModel.findOne({ name: "Salt" }).orFail();
    await VariantModel.create({
      productId: salt._id,
      sku: "SALT-500",
      kind: "PACK",
      pack: { size: 500, unit: "g" },
      pricePaise: 1500,
    });

    const counts = await removeDemoData(SYSTEM);

    expect(counts).toMatchObject({ dishes: 15, recipes: 15, orders: 1 });
    expect(await countRecords()).toBe(before);
    expect(await real()).toEqual(realBefore);
    expect(await ShopSettingsModel.countDocuments()).toBe(1);
    expect(await AuditLogModel.countDocuments({ action: "DEMO_REMOVED" })).toBe(1);
    expect(Object.values(await countDemoData()).every((count) => count === 0)).toBe(true);
  });

  it("refuses, and changes nothing, while a real product is in a demo category", async () => {
    await seedDemoData();
    const category = await CategoryModel.findOne({ name: "Spices" }).orFail();
    await addRealProducts(category._id);
    const before = await countRecords();

    const error: unknown = await removeDemoData(SYSTEM).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(DemoDataInUseError);
    expect((error as DemoDataInUseError).uses).toEqual([
      { what: "Products in a demo category", names: ["Real Dal", "Real Rice", "Real Salt"] },
    ]);
    expect(await countRecords()).toBe(before);
  });

  it("refuses while an open order also holds real stock", async () => {
    const category = await CategoryModel.create({ type: "PRODUCT", name: "My Groceries" });
    await addRealProducts(category._id);
    await seedDemoData();
    const realVariant = await VariantModel.findOne({ isDemo: false }).orFail();
    await placeTestOrder(realVariant._id);

    await expect(removeDemoData(SYSTEM)).rejects.toThrow(DemoDataInUseError);
    await OrderModel.collection.updateMany({}, { $set: { status: "CANCELLED" } });
    await expect(removeDemoData(SYSTEM)).resolves.toMatchObject({ orders: 1 });
  });

  it("removes demo customers with their data", async () => {
    await CustomerModel.create({
      mobile: "+919876543210",
      name: "Demo Customer",
      consent: { policyVersion: 1, acceptedAt: new Date() },
      isDemo: true,
    });
    expect(await removeDemoData(SYSTEM)).toMatchObject({ customers: 1 });
    expect(await CustomerModel.countDocuments()).toBe(0);
  });

  it("does nothing when there is no demo data", async () => {
    await removeDemoData(SYSTEM);
    expect(await AuditLogModel.countDocuments()).toBe(0);
  });

  it("allows loading it again", async () => {
    await seedDemoData();
    await removeDemoData(SYSTEM);
    await expect(seedDemoData()).resolves.toMatchObject({ settingsCreated: false });
  });
});
