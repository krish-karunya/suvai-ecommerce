import { connectToDatabase } from "@/server/db/connect";
import { DeliveryAreaModel } from "@/server/db/models/delivery-area";
import type { AreaOption } from "@/shared/schemas/account";

/** The areas the shop delivers to now, A–Z, for address forms (FR-012, FR-025). */
export async function listActiveDeliveryAreas(): Promise<AreaOption[]> {
  await connectToDatabase();
  const areas = await DeliveryAreaModel.find({ active: true }, { name: 1 }).sort({ nameLower: 1 }).lean();
  return areas.map(({ _id, name }) => ({ id: String(_id), name }));
}
