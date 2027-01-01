import localFont from "next/font/local";

/**
 * SUVAI typefaces (DESIGN_SYSTEM §2), self-hosted so no request goes to Google.
 * Both are open source (SIL Open Font License, see the LICENSE files here).
 *
 * The Latin files do not contain the rupee sign, so each family has a tiny second
 * file that holds only "₹". It comes first in the font stack (see globals.css) and
 * its unicode-range keeps the browser from using it for anything else.
 * (next/font needs every option written out as a literal.)
 */

const fraunces = localFont({
  src: "./fraunces-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-fraunces",
  adjustFontFallback: "Times New Roman",
});

const frauncesRupee = localFont({
  src: "./fraunces-rupee.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-fraunces-rupee",
  adjustFontFallback: false,
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

const plusJakartaSans = localFont({
  src: "./plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-jakarta",
});

const plusJakartaSansRupee = localFont({
  src: "./plus-jakarta-sans-rupee.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-jakarta-rupee",
  adjustFontFallback: false,
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

/** Class names that define the font variables; set once on <html>. */
export const fontVariables = [fraunces, frauncesRupee, plusJakartaSans, plusJakartaSansRupee]
  .map((font) => font.variable)
  .join(" ");
