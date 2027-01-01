/** Text clean-up for unique names, web addresses and search, in English and Tamil (database D-06). */

/** Invisible joiners that some Tamil keyboards add; they would make equal words look different. */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;
/** Latin accents only. Tamil vowel signs are also "marks" and must stay. */
const LATIN_ACCENTS = /[\u0300-\u036F]/g;
const WORD_BREAK = /[^\p{L}\p{M}\p{N}]+/u;

/** One clean spelling of a name: no outer or double spaces. */
export function cleanName(text: string): string {
  return text.normalize("NFC").replace(ZERO_WIDTH, "").replace(/\s+/g, " ").trim();
}

/** Lower-case copy used for unique checks: "  Toor  Dal" → "toor dal". */
export function lowerKey(text: string): string {
  return cleanName(text).toLowerCase();
}

function words(text: string): string[] {
  const plain = lowerKey(text).normalize("NFD").replace(LATIN_ACCENTS, "").normalize("NFC");
  return plain.split(WORD_BREAK).filter((word) => word !== "");
}

/** "Dals & Pulses" → "dals-pulses". Tamil letters are kept. */
export function slugify(text: string): string {
  return words(text).join("-");
}

/** Every different word of a name and its aliases; search matches the start of any of them (FR-002). */
export function searchTokensFor(names: readonly string[]): string[] {
  return [...new Set(names.flatMap(words))];
}
