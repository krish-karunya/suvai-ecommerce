import { cn } from "@/ui/lib/cn";

/** Two digits are enough in a badge; anything above shows as "99+". */
const MAX_SHOWN = 99;

interface CountBadgeProps {
  count: number;
  className?: string;
}

/** Small turmeric counter on cart, orders and stock links. Hidden at zero. */
export function CountBadge({ count, className }: CountBadgeProps) {
  if (count <= 0) {
    return null;
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-turmeric-500 px-1 text-tiny font-extrabold text-ink-900",
        className,
      )}
    >
      {count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}
    </span>
  );
}
