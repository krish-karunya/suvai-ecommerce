import { cn } from "@/ui/lib/cn";

/** The first letter of a name on a yellow circle (admins, customers). */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-turmeric-500 font-sans font-extrabold text-ink-900",
        className,
      )}
    >
      {Array.from(name)[0]?.toUpperCase()}
    </span>
  );
}
