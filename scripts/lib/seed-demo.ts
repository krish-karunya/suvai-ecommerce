import { Types, type ClientSession, type Model } from "mongoose";

import { missingIngredients } from "@/domain/availability";
import { hashPassword } from "@/server/auth/passwords";
import { connectToDatabase, inTransaction } from "@/server/db/connect";
import {
  ALL_MODELS,
  CategoryModel,
  CustomerModel,
  DeliveryAreaModel,
  DishModel,
  IngredientModel,
  ProductModel,
  RecipeModel,
  StockMovementModel,
  VariantModel,
} from "@/server/db/models";
import { countDemoData } from "@/server/services/demo-data";
import { createTemporaryPassword } from "@/shared/temporary-password";
import { slugify } from "@/shared/text";

import { initSettings } from "./init-settings";
import { PRODUCT_CATEGORIES, PRODUCTS, type DemoVariant } from "../demo/catalogue";
import { DISH_CATEGORIES, DISHES, type DemoDish } from "../demo/dishes";
import { INGREDIENTS } from "../demo/ingredients";
import { DELIVERY_AREAS, DEMO_CUSTOMERS } from "../demo/shop";

/**
 * Stands in for the admin who wrote and approved the demo recipes. No admin account has
 * this ID, so the demo data works before any account exists.
 */
const DEMO_AUTHOR_ID = new Types.ObjectId("000000000000000000000d30");

const PAISE = 100;

export interface SeedResult {
  created: Record<string, number>;
  settingsCreated: boolean;
  /** Opens the demo customers' accounts; only its hash is saved. */
  customerPassword: string;
}

/** IDs by name; asking for an unknown name is a mistake in the demo files. */
class IdsByName {
  private readonly ids = new Map<string, Types.ObjectId>();

  constructor(
    private readonly what: string,
    names: readonly string[],
  ) {
    for (const name of names) {
      this.ids.set(name, new Types.ObjectId());
    }
  }

  of(name: string): Types.ObjectId {
    const id = this.ids.get(name);
    if (!id) {
      throw new Error(`The demo data has no ${this.what} called "${name}"`);
    }
    return id;
  }
}

/**
 * Loads the demo data set (FR-045): all of it, or nothing if any part fails. Real records
 * are not touched, and existing shop settings are kept.
 */
export async function seedDemoData(): Promise<SeedResult> {
  await connectToDatabase();
  // In development the first connection builds the indexes; that can't run during a transaction.
  await Promise.all(ALL_MODELS.map((model) => model.init()));

  const customerPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(customerPassword);

  return inTransaction(async (session) => {
    const existing = Object.values(await countDemoData(session)).reduce((sum, count) => sum + count, 0);
    if (existing > 0) {
      throw new Error("Demo data is already loaded. Remove it first with: npm run demo:remove");
    }

    const records = buildRecords(passwordHash);
    const created: Record<string, number> = {};
    for (const [model, documents] of records) {
      await insertAll(model, documents, session);
      created[model.collection.name] = documents.length;
    }
    return { created, settingsCreated: await initSettings(session), customerPassword };
  });
}

async function insertAll(model: Model<never>, documents: object[], session: ClientSession): Promise<void> {
  await model.insertMany(
    documents.map((document) => ({ ...document, isDemo: true })),
    { session },
  );
}

/** Everything to save, parents before children. */
function buildRecords(passwordHash: string): [Model<never>, object[]][] {
  const productCategoryIds = new IdsByName("product category", PRODUCT_CATEGORIES);
  const dishCategoryIds = new IdsByName("dish category", DISH_CATEGORIES);
  const productIds = new IdsByName(
    "product",
    PRODUCTS.map(({ name }) => name),
  );
  const ingredientIds = new IdsByName(
    "ingredient",
    INGREDIENTS.map(({ name }) => name),
  );

  const areaIds = new IdsByName(
    "delivery area",
    DELIVERY_AREAS.map(({ name }) => name),
  );

  const variants = PRODUCTS.flatMap(({ name, variants: sizes }) =>
    sizes.map((size) => ({
      _id: new Types.ObjectId(),
      productId: productIds.of(name),
      sku: skuOf(name, size),
      ...shapeOf(size),
      pricePaise: size.rupees * PAISE,
      stockOnHand: size.stock,
      lowStockThreshold: size.kind === "PACK" ? 5 : size.minQty * 4,
    })),
  );

  const recipes = DISHES.map((dish) => ({ _id: new Types.ObjectId(), dish, dishId: new Types.ObjectId() }));
  const now = new Date();

  const records: [unknown, object[]][] = [
    [
      CategoryModel,
      [
        ...PRODUCT_CATEGORIES.map((name, displayOrder) => ({
          _id: productCategoryIds.of(name),
          type: "PRODUCT",
          name,
          displayOrder,
        })),
        ...DISH_CATEGORIES.map((name, displayOrder) => ({
          _id: dishCategoryIds.of(name),
          type: "DISH",
          name,
          displayOrder,
        })),
      ],
    ],
    [
      // Without an image the shop shows a neutral tile with the product's name (DEC-34).
      ProductModel,
      PRODUCTS.map(({ name, aliases, description, category }) => ({
        _id: productIds.of(name),
        name,
        aliases,
        description,
        categoryId: productCategoryIds.of(category),
      })),
    ],
    [VariantModel, variants],
    [
      StockMovementModel,
      variants
        .filter(({ stockOnHand }) => stockOnHand > 0)
        .map(({ _id, stockOnHand }) => ({
          variantId: _id,
          type: "RECEIVED",
          quantity: stockOnHand,
          onHandAfter: stockOnHand,
          reservedAfter: 0,
          reason: "Demo stock",
          actor: { type: "SYSTEM" },
          at: now,
        })),
    ],
    [
      IngredientModel,
      INGREDIENTS.map(({ name, aliases, baseUnit, conversions, products: [primary, ...others] }) => ({
        _id: ingredientIds.of(name),
        name,
        aliases,
        baseUnit,
        conversions,
        mapping: {
          primaryProductId: productIds.of(primary),
          alternativeProductIds: others.map((other) => productIds.of(other)),
        },
      })),
    ],
    [
      DishModel,
      recipes.map(({ _id, dish, dishId }) => ({
        _id: dishId,
        name: dish.name,
        aliases: dish.aliases,
        description: dish.description,
        dishCategoryIds: dish.categories.map((name) => dishCategoryIds.of(name)),
        mealTypes: dish.meals,
        status: "PUBLISHED",
        publishedRecipeId: _id,
        availability: availabilityOf(dish, ingredientIds, now),
      })),
    ],
    [
      RecipeModel,
      recipes.map(({ _id, dish, dishId }) => ({
        _id,
        dishId,
        version: 1,
        status: "PUBLISHED",
        source: "MANUAL",
        baseServings: dish.baseServings,
        ingredients: dish.lines.map(({ ingredient, amount, essential, scaling, prepNote }) => ({
          lineId: slugify(ingredient),
          ingredientId: ingredientIds.of(ingredient),
          ...(amount ?? { toTaste: true }),
          essential,
          scaling,
          ...(prepNote !== undefined && { prepNote }),
        })),
        steps: dish.steps.map(([text, used], index) => ({
          order: index + 1,
          text,
          ingredientLineIds: used.map(slugify),
        })),
        tips: dish.tips,
        equipment: dish.equipment,
        prepMinutes: dish.prepMinutes,
        cookMinutes: dish.cookMinutes,
        allergens: dish.allergens,
        createdBy: DEMO_AUTHOR_ID,
        approvedBy: DEMO_AUTHOR_ID,
        approvedAt: now,
        publishedAt: now,
      })),
    ],
    [
      DeliveryAreaModel,
      DELIVERY_AREAS.map(({ name, rupees }) => ({
        _id: areaIds.of(name),
        name,
        chargePaise: rupees * PAISE,
      })),
    ],
    [
      CustomerModel,
      DEMO_CUSTOMERS.map(({ name, mobile, address: { area, line, landmark } }) => ({
        name,
        mobile,
        passwordHash,
        consent: { policyVersion: 1, acceptedAt: now },
        addresses: [{ label: "HOME", deliveryAreaId: areaIds.of(area), line, landmark, isDefault: true }],
      })),
    ],
  ];
  return records as [Model<never>, object[]][];
}

/** "Toor Dal", 500 g → "DEMO-TOOR-DAL-500G", so it never clashes with a real SKU (P-24). */
function skuOf(product: string, size: DemoVariant): string {
  const suffix = size.kind === "PACK" ? `${size.size}${size.unit}` : "loose";
  return `DEMO-${slugify(product)}-${suffix}`.toUpperCase();
}

function shapeOf(size: DemoVariant): object {
  if (size.kind === "PACK") {
    return { kind: size.kind, pack: { size: size.size, unit: size.unit } };
  }
  const { kind, sellUnit, minQty, stepQty, maxQty } = size;
  return { kind, loose: { sellUnit, minQty, stepQty, maxQty } };
}

/** The same rule the shop uses (BR-026), worked out from the demo stock. */
function availabilityOf({ lines }: DemoDish, ingredientIds: IdsByName, computedAt: Date): object {
  const essentials = lines
    .filter(({ essential }) => essential)
    .map(({ ingredient }) => {
      const [primary, ...others] = INGREDIENTS.find(({ name }) => name === ingredient)?.products ?? [];
      return {
        ingredientId: ingredient,
        mapping: { active: true, primaryProductId: primary ?? null, alternativeProductIds: others },
      };
    });
  const missing = missingIngredients(essentials, isInStock);
  return {
    available: missing.length === 0,
    missingIngredientIds: missing.map((name) => ingredientIds.of(name)),
    computedAt,
  };
}

function isInStock(product: string): boolean {
  const sizes = PRODUCTS.find(({ name }) => name === product)?.variants ?? [];
  return sizes.some((size) => size.stock >= (size.kind === "PACK" ? 1 : size.minQty));
}
