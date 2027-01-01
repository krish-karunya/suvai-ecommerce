import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/ui/lib/cn";

import type { ComponentProps } from "react";

/**
 * Small status labels, never buttons (design system: StatusChip).
 * plum = new or from a meal plan, green = moving well, done = delivered,
 * turmeric = watch, tomato = problem, grey = closed or neutral, popular = "Popular" only.
 */
const chipVariants = cva(
  "inline-flex h-6.5 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption font-semibold whitespace-nowrap",
  {
    variants: {
      tone: {
        plum: "bg-plum-100 text-plum-600",
        green: "bg-brand-100 text-brand-700",
        done: "bg-brand-700 text-white",
        turmeric: "bg-turmeric-100 text-turmeric-700",
        tomato: "bg-tomato-100 text-tomato-700",
        grey: "bg-neutral-100 text-ink-600",
        popular: "bg-turmeric-500 text-ink-900",
      },
    },
    defaultVariants: { tone: "grey" },
  },
);

type ChipProps = ComponentProps<"span"> &
  VariantProps<typeof chipVariants> & {
    /** Order-status chips carry a dot; badges do not. */
    dot?: boolean;
  };

export function Chip({ className, tone, dot = false, children, ...props }: ChipProps) {
  return (
    <span className={cn(chipVariants({ tone }), className)} {...props}>
      {dot ? <Dot /> : null}
      {children}
    </span>
  );
}

/** The small round status mark, in the current text colour. */
export function Dot({ className }: { className?: string }) {
  return <span aria-hidden className={cn("size-1.75 shrink-0 rounded-full bg-current", className)} />;
}
