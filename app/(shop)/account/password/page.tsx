import { Suspense } from "react";

import { currentCustomerChangingPassword } from "@/server/auth/current-customer";
import { getAccount } from "@/server/services/customer-account";
import { findSignedInCustomer } from "@/server/services/customer-auth";
import { NewPassword } from "@/ui/shop/account/new-password";
import { NewPasswordSkeleton } from "@/ui/shop/page-skeletons";

import { ShopPage } from "../../_components/shop-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "New password", robots: { index: false } };

/**
 * Where a temporary password from the shop is replaced before anything else (FR-050
 * step 4, AC-2). Also reachable from the account's Security tab.
 */
export default function PasswordPage() {
  return (
    <ShopPage title="New password" backHref="/account?tab=security">
      <Suspense fallback={<NewPasswordSkeleton />}>
        <PasswordContent />
      </Suspense>
    </ShopPage>
  );
}

async function PasswordContent() {
  const { accountId } = await currentCustomerChangingPassword("/account/password");
  const [account, signedIn] = await Promise.all([getAccount(accountId), findSignedInCustomer(accountId)]);
  return (
    <NewPassword hasPassword={account.hasPassword} isTemporary={signedIn?.mustChangePassword ?? false} />
  );
}
