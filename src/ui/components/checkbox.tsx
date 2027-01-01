"use client";

import { Check } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";

import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/** For consent and optional items. Use Switch for settings that apply at once. */
export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "relative flex size-5.5 shrink-0 items-center justify-center rounded-[6px] bg-surface text-white inset-ring-[1.5px] inset-ring-line-300",
        "after:absolute after:-inset-[11px]",
        "data-[state=checked]:bg-brand-700 data-[state=checked]:inset-ring-0",
        "disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:inset-ring-tomato-600",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
