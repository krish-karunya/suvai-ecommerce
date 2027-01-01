import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

const DISABLED =
  "disabled:cursor-not-allowed disabled:bg-line-200 disabled:text-ink-500 disabled:inset-ring-0";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-button whitespace-nowrap transition-colors",
    "[&_svg]:size-4.5 [&_svg]:shrink-0",
    DISABLED,
  ],
  {
    variants: {
      variant: {
        /** The one main action of a view. */
        primary: "bg-brand-700 text-white hover:bg-brand-800",
        /** Second entry point on hero cards. Dark text: white on turmeric is unreadable. */
        secondary: "bg-turmeric-500 text-ink-900 hover:bg-turmeric-500/85",
        outline: "bg-surface text-brand-700 inset-ring-[1.5px] inset-ring-brand-700 hover:bg-brand-100",
        text: "bg-transparent text-brand-700 hover:text-brand-800 hover:underline disabled:bg-transparent",
        danger: "bg-tomato-600 text-white hover:bg-tomato-700",
      },
      size: {
        default: "h-12 px-5.5",
        /** 36 px, for cards and tables only; the tap area still reaches 44 px. */
        sm: "relative h-9 px-4 text-body font-bold after:absolute after:inset-x-0 after:-inset-y-1",
      },
    },
    compoundVariants: [{ variant: "text", class: "px-2" }],
    defaultVariants: { variant: "primary", size: "default" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Style the child element (usually a link) as the button. */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return <Slot.Root className={classes} {...props} />;
  }
  return <button type={type ?? "button"} className={classes} {...props} />;
}
