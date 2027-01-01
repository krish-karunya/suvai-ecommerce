"use client";

import { ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { formatMobile } from "@/shared/contact";
import type { Account, AreaOption } from "@/shared/schemas/account";
import { Avatar } from "@/ui/components/avatar";
import { Button } from "@/ui/components/button";
import { Chip } from "@/ui/components/chip";
import { Refreshing } from "@/ui/components/refreshing";
import { cn } from "@/ui/lib/cn";
import { useRefresh } from "@/ui/lib/use-refresh";

import { logOutCustomer } from "../use-customer";
import { AddressesPanel } from "./addresses-panel";
import { ProfilePanel } from "./profile-panel";
import { SecurityPanel } from "./security-panel";
import { ACCOUNT_TABS, type AccountTab } from "./tabs";

const TAB_NAMES: Record<AccountTab, string> = {
  profile: "Profile",
  addresses: "Addresses",
  security: "Security",
};

const LINKS = [
  { label: "My orders", href: "/my-orders" },
  { label: "Delivery information", href: "/info/delivery" },
  { label: "Cancellation policy", href: "/info/cancellation" },
  { label: "Privacy policy", href: "/info/privacy" },
  { label: "Call or WhatsApp the shop", href: "/info/about" },
] as const;

interface AccountScreenProps {
  account: Account;
  /** The Google email, partly hidden; null when Google isn't linked. */
  googleEmail: string | null;
  areas: AreaOption[];
  initialTab: AccountTab;
}

/** C18 Account: Profile, Addresses and Security tabs, links and log out (FR-048, FR-049, FR-051). */
export function AccountScreen({ account, googleEmail, areas, initialTab }: AccountScreenProps) {
  const { refreshing, refresh } = useRefresh();
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [flash, setFlash] = useState<string>();
  const [loggingOut, setLoggingOut] = useState(false);

  function changed(message: string) {
    setFlash(message);
    refresh();
  }

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-lg bg-surface p-4 shadow-sm">
          <Avatar name={account.name} className="size-12 text-h3" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-h2">{account.name}</h1>
            <p className="text-label font-normal text-ink-600">{formatMobile(account.mobile)}</p>
            <div className="mt-1 flex gap-1.5">
              {account.signInMethods.includes("PASSWORD") ? <Chip>Mobile</Chip> : null}
              {account.signInMethods.includes("GOOGLE") ? <Chip>Google</Chip> : null}
            </div>
          </div>
        </div>
        <nav aria-label="More" className="hidden overflow-hidden rounded-lg bg-surface shadow-sm lg:block">
          <AccountLinks />
        </nav>
      </aside>

      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="Account" className="flex rounded-full bg-surface p-1 shadow-sm">
          {ACCOUNT_TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-selected={tab === key}
              aria-controls={`panel-${key}`}
              onClick={() => {
                setTab(key);
                setFlash(undefined);
              }}
              className={cn(
                "min-h-11 flex-1 rounded-full text-label transition-colors",
                tab === key ? "bg-brand-700 text-white" : "text-ink-900 hover:bg-brand-100",
              )}
            >
              {TAB_NAMES[key]}
            </button>
          ))}
        </div>

        {flash === undefined ? null : (
          <div
            role="status"
            className="flex items-center gap-3 rounded-md bg-brand-100 py-2 pr-1 pl-4 font-bold text-brand-700"
          >
            <span className="flex-1">{flash}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => {
                setFlash(undefined);
              }}
              className="flex size-11 items-center justify-center rounded-full hover:bg-surface"
            >
              <X className="size-4.5" aria-hidden />
            </button>
          </div>
        )}

        <Refreshing active={refreshing} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "profile" ? (
            <ProfilePanel
              key={account.name}
              account={account}
              googleEmail={googleEmail}
              onChanged={changed}
            />
          ) : tab === "addresses" ? (
            <AddressesPanel addresses={account.addresses} areas={areas} onChanged={changed} />
          ) : (
            <SecurityPanel account={account} onChanged={changed} />
          )}
        </Refreshing>

        <nav aria-label="More" className="overflow-hidden rounded-lg bg-surface shadow-sm lg:hidden">
          <AccountLinks />
        </nav>
        <Button
          variant="outline"
          className="lg:self-start"
          busy={loggingOut}
          onClick={() => {
            setLoggingOut(true);
            logOutCustomer().catch(() => {
              setLoggingOut(false);
            });
          }}
        >
          {loggingOut ? "Logging out…" : "Log out"}
        </Button>
      </div>
    </div>
  );
}

function AccountLinks() {
  return (
    <ul className="divide-y divide-line-200">
      {LINKS.map(({ label, href }) => (
        <li key={href}>
          <Link href={href} className="flex min-h-13 items-center justify-between px-4 hover:bg-cream-050">
            {label}
            <ChevronRight className="size-4.5 text-ink-500" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
