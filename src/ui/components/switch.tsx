"use client";

import { Switch as SwitchPrimitive } from "radix-ui";

import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/** For on/off settings that apply at once: "Already at home", Active, Pause orders. */
export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative h-6.5 w-11 shrink-0 rounded-full bg-line-300 transition-colors after:absolute after:inset-x-0 after:-inset-y-[9px]",
        "disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-brand-700",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 translate-x-[3px] rounded-full bg-surface shadow-sm transition-transform data-[state=checked]:translate-x-[21px]" />
    </SwitchPrimitive.Root>
  );
}
