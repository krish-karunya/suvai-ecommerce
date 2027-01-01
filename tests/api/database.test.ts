import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { connectToDatabase, inTransaction } from "@/server/db/connect";
import {
  AuditLogModel,
  CounterModel,
  CustomerModel,
  DeliveryAreaModel,
  IngredientModel,
  OrderModel,
  ProductModel,
  RecipeModel,
  VariantModel,
} from "@/server/db/models";
import { isDuplicateKeyError } from "@/server/describe-error";

import { setUpTestDatabase } from "./database";

setUpTestDatabase("foundation");

const id = () => new Types.ObjectId();

/** Resolves to the fields of the unique index that refused the write. */
async function duplicateFields(write: Promise<unknown>): Promise<string[]> {
  const error: unknown = await write.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  return isDuplicateKeyError(error) ? Object.keys(error.keyPattern) : [];
}

describe("connection (SPIKE-3)", () => {
  it("is opened once and reused", async () => {
    const [first, second] = await Promise.all([connectToDatabase(), connectToDatabase()]);
    expect(first).toBe(second);
    expect(first.connection.readyState).toBe(1);
  });
});

describe("transactions (database §8.2)", () => {
  it("saves all writes together", async () => {
    await inTransaction(async (session) => {
      await CounterModel.create([{ _id: "order:270101", seq: 1 }], { session });
      await DeliveryAreaModel.create([{ name: "Gandhi Nagar", chargePaise: 3000 }], { session });
    });
    expect(await CounterModel.countDocuments()).toBe(1);
    expect(await DeliveryAreaModel.countDocuments()).toBe(1);
  });

  it("saves nothing when a later step fails", async () => {
    await expect(
      inTransaction(async (session) => {
        await CounterModel.create([{ _id: "order:270101", seq: 1 }], { session });
        throw new Error("Out of stock");
      }),
    ).rejects.toThrow("Out of stock");
    expect(await CounterModel.countDocuments()).toBe(0);
  });

  it("gives every caller its own number when many count at once", async () => {
    await CounterModel.create({ _id: "order:270101" });
    const numbers = await Promise.all(
      Array.from({ length: 8 }, () =>
        inTransaction(async (session) => {
          const counter = await CounterModel.findByIdAndUpdate(
            "order:270101",
            { $inc: { seq: 1 } },
            { session, returnDocument: "after" },
          ).orFail();
          return counter.seq;
        }),
      ),
    );
    expect(numbers.sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("unique rules", () => {
  it("refuses the same pack size twice on one product (FR-028 AC-2)", async () => {
    const pack = (sku: string, productId: Types.ObjectId) => ({
      productId,
      sku,
      kind: "PACK" as const,
      pack: { size: 1000, unit: "g" as const },
      pricePaise: 11_000,
    });
    const product = id();
    await VariantModel.create(pack("RICE-1KG", product));
    expect(await duplicateFields(VariantModel.create(pack("RICE-1KG-B", product)))).toEqual([
      "productId",
      "pack.size",
      "pack.unit",
    ]);
    await expect(VariantModel.create(pack("DAL-1KG", id()))).resolves.toBeDefined();
  });

  it("refuses an alias that belongs to another ingredient (FR-031 AC-1)", async () => {
    await IngredientModel.create({ name: "Onion", aliases: ["vengayam"], baseUnit: "g" });
    expect(
      await duplicateFields(
        IngredientModel.create({ name: "Shallot", aliases: ["Vengayam"], baseUnit: "g" }),
      ),
    ).toEqual(["matchKeys"]);
  });

  it("allows one account per mobile, and many accounts without Google (BR-041)", async () => {
    const customer = (mobile: string) => ({
      name: "Test Customer",
      mobile,
      consent: { policyVersion: 1, acceptedAt: new Date() },
    });
    await CustomerModel.create(customer("+919000000001"));
    await expect(CustomerModel.create(customer("+919000000002"))).resolves.toBeDefined();
    expect(await duplicateFields(CustomerModel.create(customer("+919000000001")))).toEqual(["mobile"]);
  });

  it("allows one published recipe per dish (FR-036)", async () => {
    const recipe = (dishId: Types.ObjectId, version: number) => ({
      dishId,
      version,
      status: "PUBLISHED" as const,
      source: "MANUAL" as const,
      baseServings: 4,
      prepMinutes: 5,
      cookMinutes: 5,
      createdBy: id(),
      ingredients: [{ lineId: "a", ingredientId: id(), toTaste: true }],
      steps: [{ order: 1, text: "Cook." }],
    });
    const dish = id();
    await RecipeModel.create(recipe(dish, 1));
    expect(await duplicateFields(RecipeModel.create(recipe(dish, 2)))).toEqual(["dishId"]);
  });
});

describe("edits", () => {
  it("notices when two people change the same record (BR-018)", async () => {
    await ProductModel.create({ name: "Onion", categoryId: id() });
    const first = await ProductModel.findOne().orFail();
    const second = await ProductModel.findOne().orFail();
    first.description = "Red onion";
    await first.save();
    second.description = "Small onion";
    await expect(second.save()).rejects.toMatchObject({ name: "VersionError" });
  });

  it("never changes an audit entry (BR-017)", async () => {
    const entry = await AuditLogModel.create({ actor: { type: "SYSTEM" }, action: "SETTINGS_UPDATE" });
    await expect(AuditLogModel.updateOne({ _id: entry._id }, { action: "BLOCK" })).rejects.toThrow(
      /append-only/,
    );
    entry.action = "BLOCK";
    await expect(entry.save()).rejects.toThrow(/append-only/);
    const days = (entry.expiresAt.getTime() - entry.at.getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(400);
  });

  it("leaves password hashes out unless asked for", async () => {
    await CustomerModel.create({
      name: "Test Customer",
      mobile: "+919000000001",
      passwordHash: "hash",
      consent: { policyVersion: 1, acceptedAt: new Date() },
    });
    expect((await CustomerModel.findOne().orFail()).passwordHash).toBeUndefined();
    expect((await CustomerModel.findOne().select("+passwordHash").orFail()).passwordHash).toBe("hash");
  });
});

describe("indexes (database §2 to §7)", () => {
  /** Name of the index MongoDB picks, or "COLLSCAN" when it has to read everything. */
  async function indexUsed(query: { explain: (level: "queryPlanner") => unknown }): Promise<string> {
    const plan = JSON.stringify(await query.explain("queryPlanner"));
    return /"indexName":"([^"]+)"/.exec(plan)?.[1] ?? "COLLSCAN";
  }

  it("serves the main order queries", async () => {
    expect(await indexUsed(OrderModel.find({ customerId: id() }).sort({ placedAt: -1 }))).toBe(
      "customerId_1_placedAt_-1",
    );
    expect(await indexUsed(OrderModel.find({ status: "PLACED" }).sort({ placedAt: -1 }))).toBe(
      "status_1_placedAt_-1",
    );
    // Retention job: old orders that still hold personal data (FR-043 AC-3).
    expect(await indexUsed(OrderModel.find({ personalData: null, placedAt: { $lt: new Date() } }))).toBe(
      "placedAt_1",
    );
  });

  it("serves search by the start of a word, in English and Tamil (FR-002)", async () => {
    await ProductModel.create({ name: "Tomato", aliases: ["thakkali", "தக்காளி"], categoryId: id() });
    for (const typed of ["tom", "thak", "தக்"]) {
      const query = () => ProductModel.find({ searchTokens: new RegExp(`^${typed}`) });
      expect(await query()).toHaveLength(1);
      expect(await indexUsed(query())).toBe("searchTokens_1");
    }
  });
});
