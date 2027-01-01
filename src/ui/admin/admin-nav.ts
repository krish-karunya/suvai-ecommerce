import {
  ClipboardList,
  CookingPot,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Settings,
  Sprout,
  Tag,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Which live count this item carries, if any (DD-17). */
  count?: keyof AdminCounts;
}

/** Counts shown in the menu: orders waiting to be accepted and low-stock pack sizes. */
export interface AdminCounts {
  newOrders: number;
  lowStock: number;
}

export const ADMIN_HOME = "/admin";
/** On laptops the name at the bottom of the menu links to it. */
export const ADMIN_ACCOUNTS = "/admin/settings/admins";
export const ADMIN_ORDERS = "/admin/orders";
/** Opening hours and the pause switch live here; the status chip links to it (DD-02). */
export const ADMIN_HOURS = "/admin/settings?tab=hours";

const DASHBOARD: AdminNavItem = { label: "Dashboard", href: ADMIN_HOME, icon: LayoutDashboard };
const ORDERS: AdminNavItem = {
  label: "Orders",
  href: ADMIN_ORDERS,
  icon: ClipboardList,
  count: "newOrders",
};
const STOCK: AdminNavItem = { label: "Stock", href: "/admin/stock", icon: Package, count: "lowStock" };
const PRODUCTS: AdminNavItem = { label: "Products", href: "/admin/products", icon: Tag };
const REST: readonly AdminNavItem[] = [
  { label: "Categories", href: "/admin/categories", icon: LayoutGrid },
  { label: "Ingredients", href: "/admin/ingredients", icon: Sprout },
  { label: "Dishes", href: "/admin/dishes", icon: CookingPot },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

/** Laptop sidebar, in order. */
export const SIDEBAR_NAV: readonly AdminNavItem[] = [DASHBOARD, ORDERS, PRODUCTS, STOCK, ...REST];

/** Phone bottom bar; "More" opens the remaining sections. */
export const PHONE_NAV: readonly AdminNavItem[] = [ORDERS, STOCK, DASHBOARD];
export const PHONE_MORE_NAV: readonly AdminNavItem[] = [
  PRODUCTS,
  ...REST,
  { label: "Admin accounts", href: ADMIN_ACCOUNTS, icon: UserCog },
];

/** The dashboard is active only on its own page; other sections include their sub-pages. */
export function isActiveAdminItem(pathname: string, href: string): boolean {
  return pathname === href || (href !== ADMIN_HOME && pathname.startsWith(`${href}/`));
}
