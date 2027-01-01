"use client";

import { ShoppingCart } from "lucide-react";
import Link from "next/link";

import { formatRupees } from "@/shared/money";
import { CountBadge } from "@/ui/components/count-badge";

import { CART_HREF } from "./shop-nav";
import { itemCountLabel, useCartSummary } from "./use-cart-summary";

/** Cart link in the desktop header, with the item count and estimated total. */
export function HeaderCartLink() {
  const { itemCount, totalPaise } = useCartSummary();
  return (
    <Link href={CART_HREF} className="relative flex min-h-11 items-center gap-3">
      <ShoppingCart className="size-6" strokeWidth={1.75} aria-hidden />
      <CountBadge count={itemCount} className="absolute top-0.5 left-3.5" />
      {itemCount === 0 ? (
        <b className="text-body font-bold">Cart</b>
      ) : (
        <span className="flex flex-col">
          <span className="text-tiny font-normal text-ink-600">
            <span className="sr-only">Cart, </span>
            {itemCountLabel(itemCount)}
          </span>
          <b className="text-body leading-4 font-bold">{formatRupees(totalPaise)}</b>
        </span>
      )}
    </Link>
  );
}
