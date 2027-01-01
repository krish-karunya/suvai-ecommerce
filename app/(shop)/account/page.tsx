import { Suspense } from "react";

import { currentCustomer } from "@/server/auth/current-customer";
import { getAccount } from "@/server/services/customer-account";
import { listActiveDeliveryAreas } from "@/server/shop/delivery-areas";
import { maskEmail } from "@/shared/contact";
import { Skeleton } from "@/ui/components/loading";
import { AccountScreen } from "@/ui/shop/account/account-screen";
import { accountTabOf } from "@/ui/shop/account/tabs";

import { ShopPage } from "../_components/shop-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

interface AccountPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** C18 Account (FR-049, FR-051). Rendered only for the signed-in customer. */
export default function AccountPage({ searchParams }: AccountPageProps) {
  return (
    <ShopPage title="Account">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <AccountContent searchParams={searchParams} />
      </Suspense>
    </ShopPage>
  );
}

async function AccountContent({ searchParams }: AccountPageProps) {
  const { accountId } = await currentCustomer("/account");
  const [account, areas, query] = await Promise.all([
    getAccount(accountId),
    listActiveDeliveryAreas(),
    searchParams,
  ]);
  return (
    <AccountScreen
      account={account}
      googleEmail={
        account.signInMethods.includes("GOOGLE") && account.email ? maskEmail(account.email) : null
      }
      areas={areas}
      initialTab={accountTabOf(query.tab)}
    />
  );
}
