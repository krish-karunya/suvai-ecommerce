import { Error as MongooseError } from "mongoose";

import { connectToDatabase } from "@/server/db/connect";
import { CustomerModel } from "@/server/db/models/customer";
import { DeliveryAreaModel } from "@/server/db/models/delivery-area";
import { OrderModel } from "@/server/db/models/order";
import { isDuplicateKeyError } from "@/server/describe-error";
import { AppError } from "@/server/errors";
import type { DeliveryAreaInput, DeliveryAreaRecord, DeliveryAreaUpdate } from "@/shared/schemas/settings";

import { recordAudit } from "./audit";

/** Where the shop delivers, and for how much (FR-025, BR-010; API-046 to API-049). */

interface Editor {
  adminId: string;
  requestId: string;
}

const DUPLICATE_NAME = "An area with this name already exists";

interface AreaDocument {
  _id: unknown;
  name: string;
  pincode?: string | null;
  chargePaise: number;
  active: boolean;
  __v?: number;
}

function toRecord(area: AreaDocument): DeliveryAreaRecord {
  return {
    id: String(area._id),
    name: area.name,
    pincode: area.pincode ?? null,
    chargePaise: area.chargePaise,
    active: area.active,
    version: area.__v ?? 0,
  };
}

/** API-046: every area, A–Z; switched-off ones too. */
export async function listDeliveryAreas(): Promise<DeliveryAreaRecord[]> {
  await connectToDatabase();
  const areas = await DeliveryAreaModel.find().sort({ nameLower: 1 }).lean();
  return areas.map(toRecord);
}

/** The areas customers can choose now (FR-012), with their charges. */
export async function listActiveAreas(): Promise<{ id: string; name: string; chargePaise: number }[]> {
  await connectToDatabase();
  const areas = await DeliveryAreaModel.find({ active: true }, { name: 1, chargePaise: 1 })
    .sort({ nameLower: 1 })
    .lean();
  return areas.map(({ _id, name, chargePaise }) => ({ id: String(_id), name, chargePaise }));
}

/** API-047. */
export async function createDeliveryArea(
  input: DeliveryAreaInput,
  editor: Editor,
): Promise<DeliveryAreaRecord> {
  await connectToDatabase();
  const area = new DeliveryAreaModel({ ...input, pincode: input.pincode ?? undefined });
  await save(area);
  await audit(editor, String(area._id), "CREATE");
  return toRecord(area.toObject());
}

/**
 * API-048. Placed orders keep the charge they were placed with (BR-014); a switched-off
 * area disappears from checkout and from new addresses (FR-025 AC-3).
 */
export async function updateDeliveryArea(
  id: string,
  { version, ...changes }: DeliveryAreaUpdate,
  editor: Editor,
): Promise<DeliveryAreaRecord> {
  await connectToDatabase();
  const area = await DeliveryAreaModel.findById(id);
  if (!area) {
    throw new AppError("NOT_FOUND", { message: "This area no longer exists" });
  }
  if (area.__v !== version) {
    throw new AppError("CONFLICT", { details: { current: toRecord(area.toObject()) } });
  }
  for (const [field, value] of Object.entries(changes)) {
    if (value !== undefined) {
      area.set(field, value ?? undefined);
    }
  }
  // Mongoose counts versions for arrays only; every edit of an area counts here.
  area.increment();
  await save(area);
  await audit(editor, id, changes.active === false ? "DEACTIVATE" : "UPDATE");
  return toRecord(area.toObject());
}

/**
 * API-049: only while no order or saved address uses the area; otherwise it is switched
 * off instead, so old orders keep where they went (FR-025 rule).
 */
export async function deleteDeliveryArea(id: string, editor: Editor): Promise<void> {
  await connectToDatabase();
  const [orders, customers] = await Promise.all([
    OrderModel.countDocuments({ "addressSnapshot.deliveryAreaId": id }),
    CustomerModel.countDocuments({ "addresses.deliveryAreaId": id }),
  ]);
  if (orders + customers > 0) {
    throw new AppError("IN_USE", {
      message: "Orders or saved addresses use this area. Switch it off instead",
      details: { orders, savedAddresses: customers },
    });
  }
  const { deletedCount } = await DeliveryAreaModel.deleteOne({ _id: id });
  if (deletedCount === 0) {
    throw new AppError("NOT_FOUND", { message: "This area no longer exists" });
  }
  await audit(editor, id, "DELETE");
}

async function save(area: InstanceType<typeof DeliveryAreaModel>): Promise<void> {
  try {
    await area.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("DUPLICATE", { message: DUPLICATE_NAME, fields: { name: DUPLICATE_NAME } });
    }
    if (error instanceof MongooseError.VersionError) {
      throw new AppError("CONFLICT");
    }
    throw error;
  }
}

async function audit({ adminId, requestId }: Editor, areaId: string, change: string): Promise<void> {
  await recordAudit({
    actor: { type: "ADMIN", id: adminId },
    action: "SETTINGS_UPDATE",
    target: { type: "DELIVERY_AREA", id: areaId },
    details: { sections: "delivery", change },
    requestId,
  });
}
