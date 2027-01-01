import { ChevronRight, ShoppingCart } from "lucide-react";
import Link from "next/link";

import { formatRupees } from "@/shared/money";

import { CART_HREF } from "./shop-nav";
import { itemCountLabel, type CartSummary } from "./use-cart-summary";

/** Sticky phone bar with the item count and estimated total (design system: CartBar). */
export function CartBar({ itemCount, totalPaise }: CartSummary) {
  return (
    <Link
      href={CART_HREF}
      className="flex h-15 items-center gap-3 rounded-full bg-brand-700 px-4.5 text-body text-white shadow-lg hover:bg-brand-800"
    >
      <ShoppingCart className="size-5.5" strokeWidth={1.75} aria-hidden />
      <b className="font-bold">
        {itemCountLabel(itemCount)} · {formatRupees(totalPaise)}
      </b>
      <span className="ml-auto flex items-center gap-0.5 font-bold">
        View cart
        <ChevronRight className="size-4.5" aria-hidden />
      </span>
    </Link>
  );
}
