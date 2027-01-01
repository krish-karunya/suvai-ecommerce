import { cn } from "@/ui/lib/cn";

import type { ComponentProps, ReactNode } from "react";

/** Grey shape that holds the place of one piece of content while it loads. */
export function Skeleton({ className, ...props }: ComponentProps<"span">) {
  return (
    <span aria-hidden className={cn("block animate-pulse rounded-md bg-line-200", className)} {...props} />
  );
}

interface LoadingAreaProps {
  /** Read out once by screen readers; the grey shapes are silent. */
  label?: string;
  className?: string;
  children: ReactNode;
}

/** Stands in for a part of a page, drawn with the same cards and spacing so nothing jumps. */
export function LoadingArea({ label = "Loading…", className, children }: LoadingAreaProps) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A form field: its label and the 48 px control, and the hint below when it has one. */
export function FieldSkeleton({ hint = false, className }: { hint?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Skeleton className="my-0.5 h-3.5 w-28" />
      <Skeleton className="h-12" />
      {hint ? <Skeleton className="my-0.5 h-3 w-40" /> : null}
    </div>
  );
}

/** A button of the usual height. */
export function ButtonSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-12 rounded-full", className)} />;
}

/** Turns while something is being done; put the words next to it. Takes the text colour. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block size-4.5 shrink-0 animate-spin rounded-full border-[2.5px] border-current/30 border-t-current",
        className,
      )}
    />
  );
}
