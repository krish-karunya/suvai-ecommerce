"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CountBadge } from "@/ui/components/count-badge";
import { cn } from "@/ui/lib/cn";

import { CartBar } from "./cart-bar";
import { shellPartsFor } from "./shell-rules";
import { BOTTOM_NAV, CART_HREF, isInSection } from "./shop-nav";
import { itemCountLabel, useCartSummary } from "./use-cart-summary";

/**
 * Everything fixed to the bottom of the phone screen: the navigation and, once the cart
 * has items, the cart bar floating above it. Hidden from 1024 px.
 */
export function MobileDock() {
  const pathname = usePathname();
  const cart = useCartSummary();
  const { bottomNav, cartBar, footer } = shellPartsFor(pathname);

  if (!bottomNav) {
    return null;
  }

  const showCartBar = cartBar && cart.itemCount > 0;

  return (
    <>
      {/* Keeps the end of the page clear of the cart bar; the footer has its own room. */}
      {showCartBar && footer !== "everywhere" ? <div aria-hidden className="h-21 lg:hidden" /> : null}
      <div className="sticky bottom-0 z-30 lg:hidden">
        {showCartBar ? (
          <div className="absolute inset-x-3 bottom-full mb-3 md:inset-x-8">
            <CartBar {...cart} />
          </div>
        ) : null}
        <nav
          aria-label="Main"
          className="flex border-t border-line-200 bg-surface pb-[env(safe-area-inset-bottom)]"
        >
          {BOTTOM_NAV.map(({ label, href, icon: Icon, sections }) => {
            const active = sections.some((section) => isInSection(pathname, section));
            const isCart = href === CART_HREF;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-tiny text-ink-500",
                  active && "font-bold text-brand-700",
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.2 : 1.75} aria-hidden />
                {label}
                {isCart && cart.itemCount > 0 ? (
                  <>
                    <span className="sr-only">, {itemCountLabel(cart.itemCount)}</span>
                    <CountBadge count={cart.itemCount} className="absolute top-1.5 left-1/2 ml-1" />
                  </>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
