import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/ui/lib/cn";

import { Spinner } from "./loading";

import type { ComponentProps } from "react";

/** Not for a busy button: it keeps its colours, so the tap is seen to have worked. */
const DISABLED =
  "disabled:cursor-not-allowed disabled:bg-line-200 disabled:text-ink-500 disabled:inset-ring-0";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-button whitespace-nowrap transition-colors",
    "[&_svg]:size-4.5 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        /** The one main action of a view. */
        primary: "bg-brand-700 text-white hover:bg-brand-800",
        /** Second entry point on hero cards. Dark text: white on turmeric is unreadable. */
        secondary: "bg-turmeric-500 text-ink-900 hover:bg-turmeric-500/85",
        outline: "bg-surface text-brand-700 inset-ring-[1.5px] inset-ring-brand-700 hover:bg-brand-100",
        text: "bg-transparent text-brand-700 hover:text-brand-800 hover:underline",
        danger: "bg-tomato-600 text-white hover:bg-tomato-700",
      },
      size: {
        default: "h-12 px-5.5",
        /** 36 px, for cards and tables only; the tap area still reaches 44 px. */
        sm: "relative h-9 px-4 text-body font-bold after:absolute after:inset-x-0 after:-inset-y-1",
      },
      busy: { true: "cursor-progress", false: DISABLED },
    },
    compoundVariants: [
      { variant: "text", class: "px-2" },
      { variant: "text", busy: false, class: "disabled:bg-transparent" },
    ],
    defaultVariants: { variant: "primary", size: "default", busy: false },
  },
);

type ButtonProps = ComponentProps<"button"> &
  Omit<VariantProps<typeof buttonVariants>, "busy"> & {
    /** The button's own work is going on: shows a spinner and can't be used again. */
    busy?: boolean;
    /** Style the child element (usually a link) as the button. */
    asChild?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  busy = false,
  asChild = false,
  type,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, busy }), className);
  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      type={type ?? "button"}
      className={classes}
      disabled={busy || disabled}
      {...(busy && { "aria-busy": true })}
      {...props}
    >
      {busy ? <Spinner /> : null}
      {children}
    </button>
  );
}
