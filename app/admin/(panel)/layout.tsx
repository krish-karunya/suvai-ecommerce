import { Suspense, type ReactNode } from "react";

import { AdminPhoneBar } from "@/ui/admin/admin-phone-bar";
import { AdminSidebar } from "@/ui/admin/admin-sidebar";
import { SignedInAdminSkeleton } from "@/ui/admin/page-skeletons";
import { FallbackOnError } from "@/ui/components/fallback-on-error";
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
            <FallbackOnError fallback={null}>
              <Suspense fallback={<SignedInAdminSkeleton />}>
                <SignedInAdmin />
              </Suspense>
            </FallbackOnError>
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
