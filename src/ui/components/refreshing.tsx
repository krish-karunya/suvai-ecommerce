import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/**
 * Fades its content while newer data is on the way. It can't be used meanwhile, because
 * anything typed would be lost when the new data arrives.
 */
export function Refreshing({ active, className, ...props }: ComponentProps<"div"> & { active: boolean }) {
  return (
    <div
      inert={active}
      aria-busy={active}
      // The delay keeps a quick refresh from flickering.
      className={cn("transition-opacity", active && "opacity-50 delay-150", className)}
      {...props}
    />
  );
}
