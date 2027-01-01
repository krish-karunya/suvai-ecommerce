import { cn } from "@/ui/lib/cn";

const TONES = [
  "bg-pastel-mint",
  "bg-pastel-peach",
  "bg-pastel-lavender",
  "bg-pastel-butter",
  "bg-pastel-sky",
];

/** The same name always gets the same colour. */
export function toneFor(name: string): string | undefined {
  const sum = Array.from(name).reduce((total, letter) => total + (letter.codePointAt(0) ?? 0), 0);
  return TONES[sum % TONES.length];
}

interface PlaceholderImageProps {
  name: string;
  className?: string;
}

/**
 * A neutral tile with the item's name, for products and dishes without a photo (DEC-34,
 * FR-045). The name is hidden from screen readers because the card says it as well.
 */
export function PlaceholderImage({ name, className }: PlaceholderImageProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex size-full items-center justify-center overflow-hidden p-2 text-center",
        "text-label font-semibold break-words text-ink-900",
        toneFor(name),
        className,
      )}
    >
      {name}
    </div>
  );
}
