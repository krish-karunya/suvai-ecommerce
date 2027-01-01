import { cn } from "@/ui/lib/cn";

/** SUVAI in the display serif. There is no logo until the owner supplies one (DD-06). */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-[1.5625rem] leading-none font-bold tracking-[0.5px]", className)}>
      SUVAI
    </span>
  );
}
