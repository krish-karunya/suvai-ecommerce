import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/** Shared look of text-like controls: 48 px tall, white, and a red edge when invalid. */
export const controlClasses = cn(
  "h-12 w-full min-w-0 rounded-md bg-surface px-3.5 text-button font-medium text-ink-900 inset-ring inset-ring-line-300",
  "placeholder:text-ink-500 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-ink-500",
  "aria-invalid:inset-ring-[1.5px] aria-invalid:inset-ring-tomato-600",
);

export function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return <input type={type} className={cn(controlClasses, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(controlClasses, "h-auto min-h-24 py-3", className)} {...props} />;
}
