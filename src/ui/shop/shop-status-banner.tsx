"use client";

import { Clock, TriangleAlert } from "lucide-react";

import { splitStatusMessage, type ShopInfo, type ShopState } from "@/shared/shop";
import { Dot } from "@/ui/components/chip";
import { Skeleton } from "@/ui/components/loading";
import { cn } from "@/ui/lib/cn";

import { useLiveStatus } from "./use-live-status";

const BANNER: Record<ShopState, string> = {
  OPEN: "bg-brand-100 text-brand-700",
  CLOSED: "bg-neutral-100 text-ink-600",
  PAUSED: "bg-tomato-100 text-tomato-700",
};

/**
 * The shop's state under the phone header (FR-001, FR-024, BR-027).
 * On desktop the same message sits in the green strip (ShopStatusText).
 */
export function ShopStatusBanner({ shop }: { shop: Pick<ShopInfo, "opening" | "status"> }) {
  const status = useLiveStatus(shop.opening, shop.status);
  const { headline, detail } = splitStatusMessage(status.message);
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-9 items-start gap-1.5 px-4 py-2.5 text-caption md:px-8 lg:hidden",
        BANNER[status.state],
      )}
    >
      <StatusIcon state={status.state} />
      <p>
        <b className="font-bold">{headline}</b>
        {detail ? <span className="text-ink-900"> · {detail}</span> : null}
      </p>
    </div>
  );
}

/** Keeps the banner's height while the shop's state loads. */
export function ShopStatusBannerPlaceholder() {
  return (
    <div aria-hidden className="flex min-h-9 items-center bg-neutral-100 px-4 md:px-8 lg:hidden">
      <Skeleton className="h-3 w-56 bg-line-300/60" />
    </div>
  );
}

function StatusIcon({ state }: { state: ShopState }) {
  switch (state) {
    case "OPEN":
      return <Dot className="mt-1" />;
    case "CLOSED":
      return <Clock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />;
    case "PAUSED":
      return <TriangleAlert className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />;
  }
}
