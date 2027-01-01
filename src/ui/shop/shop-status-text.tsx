"use client";

import type { ShopInfo, ShopState } from "@/shared/shop";
import { Dot } from "@/ui/components/chip";

import { useLiveStatus } from "./use-live-status";

const DOT: Record<ShopState, string> = {
  OPEN: "bg-turmeric-500",
  CLOSED: "bg-line-300",
  PAUSED: "bg-tomato-500",
};

/** The shop's state in the desktop header's green strip (FR-001, FR-024). */
export function ShopStatusText({ shop }: { shop: Pick<ShopInfo, "opening" | "status"> }) {
  const status = useLiveStatus(shop.opening, shop.status);
  return (
    <p role="status" className="mr-auto flex items-center gap-1.5">
      <Dot className={DOT[status.state]} />
      {status.message}
    </p>
  );
}
