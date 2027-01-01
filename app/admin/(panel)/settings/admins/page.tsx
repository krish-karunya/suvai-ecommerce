import { currentAdmin } from "@/server/auth/current-admin";
import { listAdmins } from "@/server/services/admin-accounts";
import { formatRecent } from "@/shared/dates";
import { AdminAccounts } from "@/ui/admin/admin-accounts";
import { AdminAccountsSkeleton } from "@/ui/admin/page-skeletons";

import { AdminPage } from "../../_components/admin-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin accounts" };

/** A17 Admin accounts (FR-022). */
export default function AdminAccountsPage() {
  return (
    <AdminPage title="Admin accounts" loading={<AdminAccountsSkeleton />}>
      <Accounts />
    </AdminPage>
  );
}

async function Accounts() {
  const { id } = await currentAdmin();
  const now = new Date();
  const accounts = (await listAdmins({ adminId: id })).map((account) => ({
    ...account,
    lastSignIn: account.lastSignInAt === null ? null : formatRecent(new Date(account.lastSignInAt), now),
  }));
  return <AdminAccounts accounts={accounts} />;
}
