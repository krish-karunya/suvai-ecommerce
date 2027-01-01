import {
  CircleUserRound,
  CookingPot,
  House,
  ShoppingBasket,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

interface ShopNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Sections of the shop that light up this item. */
  sections: readonly string[];
}

export const CART_HREF = "/cart";

/** Where a temporary password is replaced (FR-050). The page comes with the account (TASK-010). */
export const CHANGE_PASSWORD_HREF = "/account/password";

/** Log-in page that comes back to `page` afterwards (FR-048). */
export function loginHref(page: string): string {
  return signInHref("/login", page);
}

/** Keeps the page to come back to when moving between log-in and sign-up. */
export function signInHref(page: "/login" | "/signup", returnTo: string): string {
  const isDefault = returnTo === "/" || /^\/(login|signup)(\?|$)/.test(returnTo);
  return isDefault ? page : `${page}?returnTo=${encodeURIComponent(returnTo)}`;
}

/** Phone bottom navigation, in order (design system: MobileNav). */
export const BOTTOM_NAV: readonly ShopNavItem[] = [
  { label: "Home", href: "/", icon: House, sections: ["/"] },
  { label: "Dishes", href: "/dishes", icon: CookingPot, sections: ["/dishes"] },
  { label: "Shop", href: "/products", icon: ShoppingBasket, sections: ["/products"] },
  { label: "Cart", href: CART_HREF, icon: ShoppingCart, sections: [CART_HREF] },
  {
    label: "Account",
    href: "/account",
    icon: CircleUserRound,
    sections: ["/account", "/my-orders", "/info"],
  },
];

/** Policy and information pages (FR-020, C19). `short` is the phone footer wording. */
export const INFO_LINKS = [
  { label: "Delivery information", short: "Delivery", href: "/info/delivery" },
  { label: "Cancellation policy", short: "Cancellation", href: "/info/cancellation" },
  { label: "Terms of use", short: "Terms", href: "/info/terms" },
  { label: "Privacy policy", short: "Privacy", href: "/info/privacy" },
  { label: "About us", short: "About us", href: "/info/about" },
] as const;

export function categoryHref(slug: string): string {
  return `/products?category=${encodeURIComponent(slug)}`;
}

/** True when the path is the section itself or a page inside it. */
export function isInSection(pathname: string, section: string): boolean {
  return pathname === section || (section !== "/" && pathname.startsWith(`${section}/`));
}
