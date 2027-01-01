import { describe, expect, it } from "vitest";

import {
  ADMIN_ACCOUNTS,
  isActiveAdminItem,
  PHONE_MORE_NAV,
  PHONE_NAV,
  SIDEBAR_NAV,
} from "@/ui/admin/admin-nav";
import { cn } from "@/ui/lib/cn";
import { shellPartsFor } from "@/ui/shop/shell-rules";
import { categoryHref, isInSection } from "@/ui/shop/shop-nav";

describe("shellPartsFor: the frame each approved screen shows", () => {
  const visible = (path: string) => {
    const { desktopHeader, categoryBar, bottomNav, cartBar, footer } = shellPartsFor(path);
    return [
      desktopHeader && "header",
      categoryBar && "categories",
      bottomNav && "nav",
      cartBar && "cart bar",
      `footer ${footer}`,
    ].filter(Boolean);
  };

  it.each([
    ["C01 home", "/", ["header", "categories", "nav", "cart bar", "footer everywhere"]],
    ["C02 search", "/search", ["header", "nav", "cart bar", "footer nowhere"]],
    ["C03 dishes", "/dishes", ["header", "nav", "footer desktop"]],
    ["C04 dish", "/dishes/vegetable-biryani", ["header", "categories", "footer desktop"]],
    ["C05 grocery list", "/meal-plan", ["header", "footer nowhere"]],
    ["C06 shop", "/products", ["header", "nav", "cart bar", "footer desktop"]],
    ["C07 product", "/products/toor-dal", ["header", "footer desktop"]],
    ["C08 cart", "/cart", ["header", "footer nowhere"]],
    ["C09 log in", "/login", ["header", "footer desktop"]],
    ["C10 sign up", "/signup", ["header", "footer desktop"]],
    ["C12 forgot password", "/forgot-password", ["header", "footer desktop"]],
    ["C13 checkout", "/checkout", ["footer nowhere"]],
    ["C15 tracking", "/t/abc123", ["header", "footer nowhere"]],
    ["C17 my orders", "/my-orders", ["header", "nav", "footer nowhere"]],
    ["C18 account", "/account", ["header", "nav", "footer desktop"]],
    ["C19 info pages", "/info/delivery", ["header", "nav", "footer desktop"]],
  ])("%s", (_screen, path, expected) => {
    expect(visible(path)).toEqual(expected);
  });
});

describe("shop navigation", () => {
  it("lights up a section for its own page and the pages inside it", () => {
    expect(isInSection("/dishes/idli", "/dishes")).toBe(true);
    expect(isInSection("/dishes", "/dishes")).toBe(true);
    expect(isInSection("/dishes-old", "/dishes")).toBe(false);
    expect(isInSection("/dishes", "/")).toBe(false);
  });

  it("escapes category slugs in links", () => {
    expect(categoryHref("a&b")).toBe("/products?category=a%26b");
  });
});

describe("admin navigation (DD-17, DD-18)", () => {
  it("lists the nine sections in the approved order", () => {
    expect(SIDEBAR_NAV.map(({ label }) => label)).toEqual([
      "Dashboard",
      "Orders",
      "Products",
      "Stock",
      "Categories",
      "Ingredients",
      "Dishes",
      "Customers",
      "Settings",
    ]);
  });

  it("reaches every section from the phone bar or its More menu", () => {
    expect(PHONE_NAV.map(({ label }) => label)).toEqual(["Orders", "Stock", "Dashboard"]);
    const onPhone = [...PHONE_NAV, ...PHONE_MORE_NAV].map(({ href }) => href);
    expect(onPhone.sort()).toEqual([...SIDEBAR_NAV.map(({ href }) => href), ADMIN_ACCOUNTS].sort());
  });

  it("marks the dashboard active only on its own page", () => {
    expect(isActiveAdminItem("/admin", "/admin")).toBe(true);
    expect(isActiveAdminItem("/admin/orders", "/admin")).toBe(false);
    expect(isActiveAdminItem("/admin/orders/1", "/admin/orders")).toBe(true);
  });
});

describe("cn", () => {
  it("keeps a SUVAI type size and a text colour together", () => {
    expect(cn("text-button text-white", "text-ink-900")).toBe("text-button text-ink-900");
    expect(cn("text-button", "text-body")).toBe("text-body");
  });
});
