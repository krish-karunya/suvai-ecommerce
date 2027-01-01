import { Check, Info, TriangleAlert, type LucideIcon } from "lucide-react";

import { cn } from "@/ui/lib/cn";

import type { ReactNode } from "react";

/** notice = needs a decision, problem = blocks progress, success = confirms an action. */
export type AlertTone = "notice" | "problem" | "success";

const TONES: Record<AlertTone, { classes: string; icon: LucideIcon; role: "alert" | "status" }> = {
  notice: { classes: "bg-turmeric-100 text-turmeric-700", icon: Info, role: "status" },
  problem: { classes: "bg-tomato-100 text-tomato-700", icon: TriangleAlert, role: "alert" },
  success: { classes: "bg-brand-100 text-brand-700", icon: Check, role: "status" },
};

interface AlertProps {
  tone: AlertTone;
  title: string;
  /** One sentence. */
  children?: ReactNode;
  /** Only when the fix is one tap. */
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone, title, children, action, className }: AlertProps) {
  const { classes, icon: Icon, role } = TONES[tone];
  return (
    <div role={role} className={cn("flex items-start gap-3 rounded-md px-4 py-3.5", classes, className)}>
      <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-body font-bold">{title}</p>
        {children ? <div className="mt-0.5 text-label font-normal text-ink-900">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}
