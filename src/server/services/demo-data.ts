import { inTransaction } from "@/server/db/connect";
import {
  AiDraftLogModel,
  AuditLogModel,
  AuthSessionModel,
  CategoryModel,
  CustomerModel,
  DeliveryAreaModel,
  DishModel,
  IngredientModel,
  OrderModel,
  ProductModel,
  RecipeModel,
  StockMovementModel,
  VariantModel,
} from "@/server/db/models";

import type { ClientSession, Types } from "mongoose";

/** Who asked for the removal: an admin in the panel, or a setup command. */
export type RemovalActor = { type: "ADMIN"; id: Types.ObjectId } | { type: "SYSTEM" };

/** Real records that still use demo records; removing those would break them. */
export interface DemoDataUse {
  what: string;
  names: string[];
}

export class DemoDataInUseError extends Error {
  constructor(readonly uses: readonly DemoDataUse[]) {
    super("Some of your own records still use demo data");
    this.name = "DemoDataInUseError";
  }
}

const OPEN_STATUSES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] as const;

type Ids = Types.ObjectId[];

/** Mongoose can't tell the type of a distinct `_id`. */
async function ids(query: PromiseLike<unknown[]>): Promise<Ids> {
  return (await query) as Ids;
}

/**
 * Finds every demo record: those with the demo flag, and those that belong to one, such as
 * a pack size added to a demo product or an order for demo goods (FR-045).
 */
async function findDemoRecords(session?: ClientSession) {
  const options = { session: session ?? null };
  const isDemo = { isDemo: true };

  const categories = await ids(CategoryModel.distinct("_id", isDemo, options));
  const products = await ids(ProductModel.distinct("_id", isDemo, options));
  const ingredients = await ids(IngredientModel.distinct("_id", isDemo, options));
  const dishes = await ids(DishModel.distinct("_id", isDemo, options));
  const areas = await ids(DeliveryAreaModel.distinct("_id", isDemo, options));
  const customers = await ids(CustomerModel.distinct("_id", isDemo, options));

  const variants = await ids(
    VariantModel.distinct("_id", { $or: [isDemo, { productId: { $in: products } }] }, options),
  );
  const recipes = await ids(
    RecipeModel.distinct("_id", { $or: [isDemo, { dishId: { $in: dishes } }] }, options),
  );
  const orders = await ids(
    OrderModel.distinct(
      "_id",
      {
        $or: [
          isDemo,
          { customerId: { $in: customers } },
          { "lines.variantId": { $in: variants } },
          { "planSnapshot.dishId": { $in: dishes } },
          { "addressSnapshot.deliveryAreaId": { $in: areas } },
        ],
      },
      options,
    ),
  );
  const stockMovements = await ids(
    StockMovementModel.distinct("_id", { $or: [isDemo, { variantId: { $in: variants } }] }, options),
  );
  const sessions = await ids(
    AuthSessionModel.distinct("_id", { accountType: "CUSTOMER", accountId: { $in: customers } }, options),
  );
  const draftLogs = await ids(RecipeModel.distinct("aiDraftLogId", { _id: { $in: recipes } }, options));

  const records = {
    categories,
    products,
    variants,
    stockMovements,
    ingredients,
    dishes,
    recipes,
    draftLogs,
    areas,
    customers,
    sessions,
    orders,
  };
  return records satisfies Record<string, Ids>;
}

type DemoRecords = Awaited<ReturnType<typeof findDemoRecords>>;
export type DemoCounts = Record<keyof DemoRecords, number>;

function countsOf(records: DemoRecords): DemoCounts {
  return Object.fromEntries(Object.entries(records).map(([name, ids]) => [name, ids.length])) as DemoCounts;
}

/** How much demo data there is, without changing anything. */
export async function countDemoData(session?: ClientSession): Promise<DemoCounts> {
  return countsOf(await findDemoRecords(session));
}

/** Real records that would be left pointing at something that no longer exists. */
async function findUses(demo: DemoRecords, session: ClientSession): Promise<DemoDataUse[]> {
  const options = { session };
  const own = { isDemo: false };
  const uses: DemoDataUse[] = [
    {
      what: "Products in a demo category",
      names: await ProductModel.distinct("name", { ...own, categoryId: { $in: demo.categories } }, options),
    },
    {
      what: "Dishes in a demo category",
      names: await DishModel.distinct("name", { ...own, dishCategoryIds: { $in: demo.categories } }, options),
    },
    {
      what: "Ingredients linked to a demo product",
      names: await IngredientModel.distinct(
        "name",
        {
          ...own,
          $or: [
            { "mapping.primaryProductId": { $in: demo.products } },
            { "mapping.alternativeProductIds": { $in: demo.products } },
          ],
        },
        options,
      ),
    },
    {
      what: "Dishes whose recipe uses a demo ingredient",
      names: await DishModel.distinct(
        "name",
        {
          _id: {
            $in: await RecipeModel.distinct(
              "dishId",
              { _id: { $nin: demo.recipes }, "ingredients.ingredientId": { $in: demo.ingredients } },
              options,
            ),
          },
        },
        options,
      ),
    },
    {
      // Deleting such an order would leave the real goods reserved for ever (BR-023).
      what: "Open orders that mix demo and real products (finish or cancel them)",
      names: await OrderModel.distinct(
        "orderNumber",
        {
          _id: { $in: demo.orders },
          status: { $in: OPEN_STATUSES },
          lines: { $elemMatch: { variantId: { $nin: demo.variants } } },
        },
        options,
      ),
    },
  ];
  return uses.filter(({ names }) => names.length > 0);
}

/**
 * Removes all demo data in one step, all or nothing (FR-045, BR-039). Refuses, and changes
 * nothing, while real records still depend on it.
 */
export async function removeDemoData(actor: RemovalActor): Promise<DemoCounts> {
  return inTransaction(async (session) => {
    const demo = await findDemoRecords(session);
    const uses = await findUses(demo, session);
    if (uses.length > 0) {
      throw new DemoDataInUseError(uses);
    }

    const options = { session };
    await OrderModel.deleteMany({ _id: { $in: demo.orders } }, options);
    await AuthSessionModel.deleteMany({ _id: { $in: demo.sessions } }, options);
    await CustomerModel.deleteMany({ _id: { $in: demo.customers } }, options);
    await StockMovementModel.deleteMany({ _id: { $in: demo.stockMovements } }, options);
    await AiDraftLogModel.deleteMany({ _id: { $in: demo.draftLogs } }, options);
    await RecipeModel.deleteMany({ _id: { $in: demo.recipes } }, options);
    await DishModel.deleteMany({ _id: { $in: demo.dishes } }, options);
    await IngredientModel.deleteMany({ _id: { $in: demo.ingredients } }, options);
    await VariantModel.deleteMany({ _id: { $in: demo.variants } }, options);
    await ProductModel.deleteMany({ _id: { $in: demo.products } }, options);
    await CategoryModel.deleteMany({ _id: { $in: demo.categories } }, options);
    await DeliveryAreaModel.deleteMany({ _id: { $in: demo.areas } }, options);
    await AuditLogModel.deleteMany({ targetId: { $in: Object.values(demo).flat() } }, options);

    const counts = countsOf(demo);
    if (Object.values(counts).some((count) => count > 0)) {
      await AuditLogModel.create([{ actor, action: "DEMO_REMOVED", details: counts }], options);
    }
    return counts;
  });
}
