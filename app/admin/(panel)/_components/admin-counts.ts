import type { AdminCounts } from "@/ui/admin/admin-nav";

/** New orders and low stock for the menu. TASK-031 reads them from the dashboard data (API-099). */
export function getAdminCounts(): Promise<AdminCounts> {
  return Promise.resolve({ newOrders: 0, lowStock: 0 });
}
