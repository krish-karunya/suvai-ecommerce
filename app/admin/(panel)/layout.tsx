import { Suspense, type ReactNode } from "react";

import { AdminPhoneBar } from "@/ui/admin/admin-phone-bar";
import { AdminSidebar } from "@/ui/admin/admin-sidebar";
import { Skeleton } from "@/ui/components/loading";
import { SkipLink } from "@/ui/components/skip-link";

import { getAdminCounts } from "./_components/admin-counts";
import { SignedInAdmin } from "./_components/signed-in-admin";

/** Frame of every signed-in admin page. The login page (A01) sits outside this group. */
export default async function AdminPanelLayout({ children }: Readonly<{ children: ReactNode }>) {
  const counts = await getAdminCounts();
  return (
    <div className="flex min-h-dvh">
      <SkipLink />
      <Suspense>
        <AdminSidebar
          counts={counts}
          account={
            <Suspense fallback={<Skeleton className="h-11 bg-white/8" />}>
              <SignedInAdmin />
            </Suspense>
          }
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        {children}
        <Suspense>
          <AdminPhoneBar counts={counts} />
        </Suspense>
      </div>
    </div>
  );
}
