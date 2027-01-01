import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { getShopInfo } from "@/server/shop/shop-info";
import { formatLongDate } from "@/shared/dates";
import { AdminTopBar } from "@/ui/admin/admin-top-bar";
import { MAIN_CONTENT_ID } from "@/ui/components/skip-link";

import { getAdminCounts } from "./admin-counts";

/** An admin page: the top bar with its title, then the content. */
export async function AdminPage({ title, children }: { title: string; children: ReactNode }) {
  const [shop, counts] = await Promise.all([getShopInfo(), getAdminCounts()]);
  return (
    <>
      <AdminTopBar
        title={title}
        subtitle={
          <Suspense fallback={<>&nbsp;</>}>
            <Today />
          </Suspense>
        }
        shopState={shop.status.state}
        newOrders={counts.newOrders}
      />
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex flex-1 flex-col gap-5 p-4 outline-none lg:px-8 lg:py-6"
      >
        {children}
      </main>
    </>
  );
}

/** Today's date in India, worked out per visit rather than when the page was built. */
async function Today() {
  await connection();
  return formatLongDate(new Date());
}
