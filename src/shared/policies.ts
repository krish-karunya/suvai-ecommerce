/**
 * The first line of the starter policy texts (DEC-71). A page counts as a draft until the
 * owner takes this line out, after the CA has checked the wording.
 */
export const DRAFT_MARKER = "**Draft — to be checked by our CA before the shop goes live.**";

export function isDraftText(text: string): boolean {
  return text.includes(DRAFT_MARKER);
}
