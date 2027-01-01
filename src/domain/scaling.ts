import type { SCALING_RULES } from "@/shared/enums";

import { roundUp, type Amount } from "./units";

export type ScalingRule = (typeof SCALING_RULES)[number];

/** P-04. */
export const MAX_SERVINGS = 20;

const ROUNDED_UNITS: readonly string[] = ["g", "ml"];

interface Servings {
  servings: number;
  baseServings: number;
}

/**
 * The amount of one recipe ingredient for the chosen servings (BR-025).
 * LINEAR grows with the servings, FIXED never changes, and WHOLE grows and is rounded up
 * to whole pieces. Grams and millilitres are always rounded up to a whole number.
 */
export function scaleAmount(
  { quantity, unit }: Amount,
  rule: ScalingRule,
  { servings, baseServings }: Servings,
): Amount {
  assertServings(servings);
  assertServings(baseServings);

  // Multiplying first keeps results exact: 210 × 7 ÷ 3 is 490, not 490.00000000000006.
  const scaled = rule === "FIXED" ? quantity : (quantity * servings) / baseServings;
  const needsWholeNumber = rule === "WHOLE" || ROUNDED_UNITS.includes(unit);
  return { quantity: needsWholeNumber ? roundUp(scaled) : scaled, unit };
}

function assertServings(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > MAX_SERVINGS) {
    throw new RangeError(`Servings must be a whole number from 1 to ${MAX_SERVINGS}`);
  }
}
