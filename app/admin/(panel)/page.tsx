import { LayoutDashboard } from "lucide-react";

import { EmptyState } from "@/ui/components/empty-state";

import { AdminPage } from "./_components/admin-page";

// Placeholder for the admin frame. The dashboard (A02, FR-044) is built in TASK-031,
// and sign-in protects every admin page from TASK-007.
export default function DashboardPage() {
  return (
    <AdminPage title="Dashboard">
      <div className="rounded-lg bg-surface shadow-sm">
        <EmptyState
          icon={LayoutDashboard}
          title="No orders yet"
          text="Today's orders and sales will show here."
        />
      </div>
    </AdminPage>
  );
}
