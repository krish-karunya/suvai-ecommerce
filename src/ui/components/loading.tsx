import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/** Grey block that holds the place of content while it loads. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-line-200", className)} {...props} />;
}

/** Brand-coloured spinner; put the words next to it. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block size-5 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-700",
        className,
      )}
    />
  );
}
