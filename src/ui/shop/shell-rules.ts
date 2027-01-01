/**
 * Which parts of the shop frame each page shows, read off the approved Stage 7 screens
 * (C01–C19). Pages that end in their own sticky action, such as the cart, hide the
 * bottom navigation; checkout has its own slim header and shows none of the frame.
 */

export type FooterVisibility = "everywhere" | "desktop" | "nowhere";

export interface ShellParts {
  desktopHeader: boolean;
  /** Desktop category row under the header. */
  categoryBar: boolean;
  /** Phone and tablet bottom navigation. */
  bottomNav: boolean;
  /** Sticky "View cart" bar above the bottom navigation, once the cart has items. */
  cartBar: boolean;
  footer: FooterVisibility;
}

export const DEFAULT_PARTS: ShellParts = {
  desktopHeader: true,
  categoryBar: false,
  bottomNav: true,
  cartBar: false,
  footer: "desktop",
};

/** First match wins. */
const RULES: readonly { path: RegExp; parts: Partial<ShellParts> }[] = [
  { path: /^\/$/, parts: { categoryBar: true, cartBar: true, footer: "everywhere" } }, // C01
  { path: /^\/search$/, parts: { cartBar: true, footer: "nowhere" } }, // C02
  { path: /^\/dishes\/[^/]+$/, parts: { categoryBar: true, bottomNav: false } }, // C04
  { path: /^\/meal-plan$/, parts: { bottomNav: false, footer: "nowhere" } }, // C05
  { path: /^\/products$/, parts: { cartBar: true } }, // C06
  { path: /^\/products\/[^/]+$/, parts: { bottomNav: false } }, // C07
  { path: /^\/cart$/, parts: { bottomNav: false, footer: "nowhere" } }, // C08
  { path: /^\/(login|signup|forgot-password)(\/|$)/, parts: { bottomNav: false } }, // C09–C12
  { path: /^\/checkout$/, parts: { desktopHeader: false, bottomNav: false, footer: "nowhere" } }, // C13
  { path: /^\/t\/[^/]+$/, parts: { bottomNav: false, footer: "nowhere" } }, // C15
  { path: /^\/my-orders$/, parts: { footer: "nowhere" } }, // C17
];

export function shellPartsFor(pathname: string): ShellParts {
  const rule = RULES.find(({ path }) => path.test(pathname));
  return { ...DEFAULT_PARTS, ...rule?.parts };
}
