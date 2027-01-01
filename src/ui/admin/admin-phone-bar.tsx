"use client";

import { LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/ui/components/dialog";
import { cn } from "@/ui/lib/cn";

import { isActiveAdminItem, PHONE_MORE_NAV, PHONE_NAV, type AdminCounts } from "./admin-nav";
import { AdminNavLink } from "./admin-nav-link";
import { MenuCount } from "./admin-sidebar";
import { SignOutButton } from "./sign-out-button";

const ITEM =
  "relative flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-caption font-semibold text-brand-100";
const ACTIVE = "font-bold text-white shadow-[inset_0_3px_0_var(--color-turmeric-500)]";

/** Phone bottom bar: Orders, Stock, Dashboard and More (DD-18). Hidden from 1024 px. */
export function AdminPhoneBar({ counts }: { counts: AdminCounts }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const inMore = PHONE_MORE_NAV.some(({ href }) => isActiveAdminItem(pathname, href));

  return (
    <nav
      aria-label="Admin menu"
      className="sticky bottom-0 z-30 flex bg-brand-900 pb-[env(safe-area-inset-bottom)] on-dark lg:hidden"
    >
      {PHONE_NAV.map(({ label, href, icon: Icon, count }) => (
        <AdminNavLink key={href} href={href} className={ITEM} activeClassName={ACTIVE}>
          <Icon className="size-5.5" strokeWidth={1.75} aria-hidden />
          {label}
          {count && counts[count] > 0 ? (
            <MenuCount
              kind={count}
              value={counts[count]}
              className="absolute top-1.5 left-1/2 ml-1.5 h-4.5 min-w-4.5 px-1 text-tiny font-extrabold"
            />
          ) : null}
        </AdminNavLink>
      ))}

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogTrigger className={cn(ITEM, inMore && ACTIVE)}>
          <Menu className="size-5.5" strokeWidth={1.75} aria-hidden />
          More
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>More</DialogTitle>
          <DialogDescription className="sr-only">Other admin sections</DialogDescription>
          <ul>
            {PHONE_MORE_NAV.map(({ label, href, icon: Icon }) => {
              const active = isActiveAdminItem(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      setMoreOpen(false);
                    }}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-md px-3 font-semibold hover:bg-cream-050",
                      active && "bg-brand-100 text-brand-700",
                    )}
                  >
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <SignOutButton className="flex min-h-12 items-center gap-3 rounded-md border-t border-line-200 px-3 font-semibold text-tomato-700 hover:bg-cream-050">
            <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
            Sign out
          </SignOutButton>
        </DialogContent>
      </Dialog>
    </nav>
  );
}
