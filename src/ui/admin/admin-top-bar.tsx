import { Bell } from "lucide-react";
import Link from "next/link";

import type { ShopState } from "@/shared/shop";
import { Dot } from "@/ui/components/chip";
import { Skeleton } from "@/ui/components/loading";
import { cn } from "@/ui/lib/cn";

import { ADMIN_HOURS, ADMIN_ORDERS } from "./admin-nav";

import type { ReactNode } from "react";

const SHOP_CHIP: Record<ShopState, { text: string; classes: string }> = {
  OPEN: { text: "Taking orders", classes: "bg-brand-100 text-brand-700" },
  CLOSED: { text: "Closed now", classes: "bg-neutral-100 text-ink-600" },
  PAUSED: { text: "Paused", classes: "bg-tomato-100 text-tomato-700" },
};

interface AdminTopBarProps {
  title: string;
  /** Second line on laptops, normally today's date. */
  subtitle: ReactNode;
  /** Null while it loads, or when it couldn't be read. */
  shopState: ShopState | null;
  loading?: boolean;
  newOrders: number;
}

/** White bar on top of every admin page: title, shop status and the new-order bell (DD-17). */
export function AdminTopBar({ title, subtitle, shopState, loading = false, newOrders }: AdminTopBarProps) {
  const chip = shopState === null ? null : SHOP_CHIP[shopState];
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2.5 border-b border-line-200 bg-surface px-4 lg:gap-4 lg:px-8">
      <div className="min-w-0">
        <h1 className="line-clamp-2 font-display text-h2 leading-6 lg:leading-6.5">{title}</h1>
        <div className="hidden text-caption font-normal text-ink-600 lg:block">{subtitle}</div>
      </div>
      <Link
        href={ADMIN_HOURS}
        className={cn(
          "relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption font-bold after:absolute after:inset-x-0 after:-inset-y-1.5 lg:ml-auto lg:h-9 lg:gap-2 lg:px-3.5 lg:text-label lg:font-bold",
          chip?.classes ?? "bg-neutral-100 text-ink-600",
        )}
      >
        <Dot />
        {loading ? (
          <>
            <Skeleton className="h-3 w-20 bg-line-300/60" />
            <span className="sr-only">Shop status</span>
          </>
        ) : (
          (chip?.text ?? "Shop status")
        )}
        <span className="sr-only">, change in Settings</span>
      </Link>
      <Link
        href={ADMIN_HOURS}
        aria-hidden
        tabIndex={-1}
        className="hidden min-h-11 items-center text-label font-bold text-brand-700 hover:underline lg:flex"
      >
        Change in Settings
      </Link>
      <Link
        href={ADMIN_ORDERS}
        aria-label={newOrders > 0 ? `New orders: ${newOrders}` : "No new orders"}
        className="relative ml-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-cream-050 inset-ring inset-ring-line-200 lg:ml-0"
      >
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        {newOrders > 0 ? (
          <span
            aria-hidden
            className="absolute top-1 right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-tomato-600 px-1 text-tiny font-extrabold text-white"
          >
            {newOrders}
          </span>
        ) : null}
      </Link>
    </header>
  );
}
