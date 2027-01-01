"use client";

import { ChevronDown, CircleUserRound, ClipboardList, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Suspense } from "react";

import { Skeleton } from "@/ui/components/loading";
import { messageOf } from "@/ui/lib/api";

import { loginHref } from "./shop-nav";
import { logOutCustomer, useCustomer } from "./use-customer";

const ITEM =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-body font-semibold outline-none data-highlighted:bg-cream-050";

interface Variant {
  variant: "desktop" | "phone";
}

/** Comes back to the same page, with its search words or filters. */
function LoginLink({ variant }: Variant) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return <LoginLinkTo variant={variant} page={query === "" ? pathname : `${pathname}?${query}`} />;
}

function LoginLinkTo({ variant, page }: Variant & { page: string }) {
  return variant === "phone" ? (
    <Link
      href={loginHref(page)}
      aria-label="Log in"
      className="ml-auto flex size-11 shrink-0 items-center justify-center"
    >
      <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
    </Link>
  ) : (
    <Link href={loginHref(page)} className="flex min-h-11 items-center gap-2">
      <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
      <b className="text-body font-bold">Log in</b>
    </Link>
  );
}

/**
 * While the browser asks who is signed in, neither "Log in" nor a name: the wrong one would
 * flash. It opens the account, which sends signed-out visitors to log in.
 */
function UnknownVisitor({ variant }: Variant) {
  return (
    <Link
      href="/account"
      aria-label="Your account"
      className={
        variant === "phone"
          ? "ml-auto flex size-11 shrink-0 items-center justify-center"
          : "flex min-h-11 items-center gap-2"
      }
    >
      <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
      {variant === "phone" ? null : <Skeleton className="h-3.5 w-12" />}
    </Link>
  );
}

/** "Log in", or the customer's first name with a menu (PRD Module K). */
export function AccountMenu({ variant }: Variant) {
  const pathname = usePathname();
  const customer = useCustomer();
  const isPhone = variant === "phone";

  if (customer.status === "loading") {
    return <UnknownVisitor variant={variant} />;
  }
  if (!customer.me.signedIn) {
    // The query is known only in the browser; pre-built pages start with the path alone.
    return (
      <Suspense fallback={<LoginLinkTo variant={variant} page={pathname} />}>
        <LoginLink variant={variant} />
      </Suspense>
    );
  }

  const { firstName } = customer.me.customer;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`${firstName}, account menu`}
        className={
          isPhone
            ? "ml-auto flex size-11 shrink-0 items-center justify-center rounded-full"
            : "flex min-h-11 max-w-45 items-center gap-2 rounded-md"
        }
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-body font-extrabold text-brand-700"
        >
          {Array.from(firstName)[0]?.toUpperCase()}
        </span>
        {isPhone ? null : (
          <>
            <b className="truncate text-body font-bold">{firstName}</b>
            <ChevronDown className="size-4 shrink-0" aria-hidden />
          </>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-40 w-52 animate-fade-in rounded-lg bg-surface p-1.5 shadow-lg"
        >
          <DropdownMenu.Item asChild className={ITEM}>
            <Link href="/account">
              <CircleUserRound className="size-5" strokeWidth={1.75} aria-hidden />
              Profile
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={ITEM}>
            <Link href="/my-orders">
              <ClipboardList className="size-5" strokeWidth={1.75} aria-hidden />
              My orders
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line-200" />
          <DropdownMenu.Item
            className={ITEM}
            onSelect={() => {
              logOutCustomer().catch((error: unknown) => {
                window.alert(messageOf(error));
              });
            }}
          >
            <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
            Log out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
