import { listActiveAreas } from "@/server/services/delivery-areas";
import type { AreaOption } from "@/shared/schemas/account";

/** The areas the shop delivers to now, A–Z, for address forms (FR-012, FR-025). */
export async function listActiveDeliveryAreas(): Promise<AreaOption[]> {
  return (await listActiveAreas()).map(({ id, name }) => ({ id, name }));
}
