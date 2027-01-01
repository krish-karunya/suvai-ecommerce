import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { currentAdmin } from "@/server/auth/current-admin";
import { getShopInfo } from "@/server/shop/shop-info";
import { formatLongDate } from "@/shared/dates";
import { AdminTopBar } from "@/ui/admin/admin-top-bar";
import { Skeleton } from "@/ui/components/loading";
import { MAIN_CONTENT_ID } from "@/ui/components/skip-link";

import { getAdminCounts } from "./admin-counts";

/**
 * An admin page: the top bar with its title, then the content. The content is rendered
 * only for a signed-in admin, so nothing in it can reach anyone else.
 */
export function AdminPage({ title, children }: { title: string; children: ReactNode }) {
  const subtitle = (
    <Suspense fallback={<>&nbsp;</>}>
      <Today />
    </Suspense>
  );
  return (
    <>
      <Suspense fallback={<AdminTopBar title={title} subtitle={subtitle} shopState={null} newOrders={0} />}>
        <TopBar title={title} subtitle={subtitle} />
      </Suspense>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex flex-1 flex-col gap-5 p-4 outline-none lg:px-8 lg:py-6"
      >
        <Suspense fallback={<Skeleton className="h-48" />}>
          <SignedInOnly>{children}</SignedInOnly>
        </Suspense>
      </main>
    </>
  );
}

/** The shop's state comes from the saved settings, read per visit (FR-024). */
async function TopBar({ title, subtitle }: { title: string; subtitle: ReactNode }) {
  const [shop, counts] = await Promise.all([getShopInfo(), getAdminCounts()]);
  return (
    <AdminTopBar
      title={title}
      subtitle={subtitle}
      shopState={shop.status.state}
      newOrders={counts.newOrders}
    />
  );
}

async function SignedInOnly({ children }: { children: ReactNode }) {
  await currentAdmin();
  return children;
}

/** Today's date in India, worked out per visit rather than when the page was built. */
async function Today() {
  await connection();
  return formatLongDate(new Date());
}
