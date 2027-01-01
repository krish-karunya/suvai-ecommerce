import { cn } from "@/ui/lib/cn";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TINTS = {
  mint: "bg-pastel-mint text-ink-500",
  peach: "bg-pastel-peach text-ink-500",
  tomato: "bg-tomato-100 text-tomato-600",
} as const;

interface EmptyStateProps {
  icon: LucideIcon;
  tint?: keyof typeof TINTS;
  title: string;
  /** One muted sentence. */
  text: string;
  /** At most two buttons. */
  actions?: ReactNode;
  /** Use "h1" when this is the whole page. */
  as?: "h1" | "h2";
  className?: string;
}

/** Calm, centred state with one clear way forward (design system: EmptyState). */
export function EmptyState({
  icon: Icon,
  tint = "mint",
  title,
  text,
  actions,
  as: Heading = "h2",
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-4 py-12 text-center", className)}>
      <span className={cn("mb-2 flex size-19 items-center justify-center rounded-full", TINTS[tint])}>
        <Icon className="size-9" strokeWidth={1.75} aria-hidden />
      </span>
      <Heading className="font-display text-h2">{title}</Heading>
      <p className="max-w-sm text-body text-ink-600">{text}</p>
      {actions ? <div className="mt-3 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </div>
  );
}
