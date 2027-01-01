import { Wordmark } from "@/ui/components/wordmark";
import { cn } from "@/ui/lib/cn";

import { SIDEBAR_NAV, type AdminCounts } from "./admin-nav";
import { AdminNavLink } from "./admin-nav-link";

import type { ReactNode } from "react";

/** Dark-green menu on laptops (DD-17). `account` shows who is signed in. */
export function AdminSidebar({ counts, account }: { counts: AdminCounts; account: ReactNode }) {
  return (
    <nav
      aria-label="Admin menu"
      className="sticky top-0 hidden h-dvh w-sidebar shrink-0 flex-col gap-1 overflow-y-auto bg-brand-900 px-4 py-5 text-brand-100 on-dark lg:flex"
    >
      <div className="px-3 pt-1 pb-5">
        <Wordmark className="text-[1.875rem] text-white" />
        <p className="mt-1 text-caption font-semibold tracking-[0.4px] text-brand-100/80">SHOP ADMIN</p>
      </div>
      {SIDEBAR_NAV.map(({ label, href, icon: Icon, count }) => (
        <AdminNavLink
          key={href}
          href={href}
          className="flex min-h-11 shrink-0 items-center gap-3 rounded-md px-3 font-semibold hover:bg-white/8 hover:text-white"
          activeClassName="bg-brand-700 font-bold text-white shadow-[inset_3px_0_0_var(--color-turmeric-500)] hover:bg-brand-700"
        >
          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
          {label}
          {count && counts[count] > 0 ? <MenuCount kind={count} value={counts[count]} /> : null}
        </AdminNavLink>
      ))}
      <div className="mt-auto pt-4">{account}</div>
    </nav>
  );
}

/** What each count means, for screen readers. */
const COUNT_MEANING: Record<keyof AdminCounts, string> = { newOrders: "new", lowStock: "low" };

export function MenuCount({
  kind,
  value,
  className,
}: {
  kind: keyof AdminCounts;
  value: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "ml-auto flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-1.5 text-caption font-extrabold",
        kind === "newOrders" ? "bg-turmeric-500 text-ink-900" : "bg-tomato-100 text-tomato-700",
        className,
      )}
    >
      {value}
      <span className="sr-only"> {COUNT_MEANING[kind]}</span>
    </span>
  );
}
