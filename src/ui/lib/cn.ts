import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** The SUVAI type styles; tailwind-merge must know them to tell sizes from colours. */
const TYPE_STYLES = [
  "display-xl",
  "display-lg",
  "h1",
  "h2",
  "h3",
  "body-lg",
  "body",
  "label",
  "caption",
  "tiny",
  "button",
  "price-lg",
  "price",
];

const merge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: TYPE_STYLES }] } },
});

/** Joins class names; a later Tailwind class wins over an earlier conflicting one. */
export function cn(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}
