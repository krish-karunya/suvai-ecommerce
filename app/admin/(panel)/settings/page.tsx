import { currentAdmin } from "@/server/auth/current-admin";
import { listDeliveryAreas } from "@/server/services/delivery-areas";
import { getAdminSettings } from "@/server/services/shop-settings";
import { POLICY_DRAFTS } from "@/server/shop/policy-drafts";
import { SettingsSkeleton } from "@/ui/admin/page-skeletons";
import { SettingsScreen } from "@/ui/admin/settings/settings-screen";
import { settingsTabOf } from "@/ui/admin/settings/tabs";

import { AdminPage } from "../_components/admin-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

interface SettingsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** A16 Settings (FR-020, FR-023 to FR-026, FR-043). */
export default function SettingsPage({ searchParams }: SettingsPageProps) {
  return (
    <AdminPage title="Settings" loading={<SettingsSkeleton />}>
      <Settings searchParams={searchParams} />
    </AdminPage>
  );
}

async function Settings({ searchParams }: SettingsPageProps) {
  const admin = await currentAdmin();
  const [settings, areas, { tab }] = await Promise.all([
    getAdminSettings(),
    listDeliveryAreas(),
    searchParams,
  ]);
  return (
    <SettingsScreen
      settings={settings}
      areas={areas}
      adminName={admin.name}
      initialTab={settingsTabOf(tab)}
      drafts={POLICY_DRAFTS}
    />
  );
}
