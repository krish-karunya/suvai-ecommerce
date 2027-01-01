import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/ui/components/button";
import { CountBadge } from "@/ui/components/count-badge";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { PlaceholderImage } from "@/ui/components/placeholder-image";
import { CartBar } from "@/ui/shop/cart-bar";
import { ShopStatusBanner } from "@/ui/shop/shop-status-banner";
import { itemCountLabel } from "@/ui/shop/use-cart-summary";

describe("CartBar", () => {
  it("shows the item count and the total in rupees", () => {
    const html = renderToStaticMarkup(<CartBar itemCount={3} totalPaise={24_500} />);
    expect(html).toContain("3 items");
    expect(html).toContain("₹245");
    expect(html).toContain('href="/cart"');
  });

  it("uses the singular for one item", () => {
    expect(itemCountLabel(1)).toBe("1 item");
  });
});

describe("CountBadge", () => {
  it("is hidden at zero and capped at 99+", () => {
    expect(renderToStaticMarkup(<CountBadge count={0} />)).toBe("");
    expect(renderToStaticMarkup(<CountBadge count={120} />)).toContain("99+");
  });
});

describe("ShopStatusBanner (FR-001, FR-024)", () => {
  it.each([
    ["OPEN", "Open now · Delivering today till 9 PM", "bg-brand-100"],
    ["CLOSED", "Closed now · Orders placed now will be delivered from tomorrow, 8 AM", "bg-neutral-100"],
    ["PAUSED", "Not taking orders · Closed for Pongal till 16 Jan", "bg-tomato-100"],
  ] as const)("shows the %s message in its own colour", (state, message, colour) => {
    const html = renderToStaticMarkup(<ShopStatusBanner status={{ state, message }} />);
    expect(html.replace(/<[^>]+>/g, "")).toBe(message);
    expect(html).toContain(colour);
  });
});

describe("Field", () => {
  it("ties the PRD error message to the control and replaces the hint", () => {
    const html = renderToStaticMarkup(
      <Field id="confirm" label="Confirm password" hint="Type it again" error="Passwords don't match">
        {(control) => <Input {...control} type="password" />}
      </Field>,
    );
    expect(html).toContain('for="confirm"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="confirm-message"');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Type it again");
  });
});

describe("Button", () => {
  it("never submits a form by accident", () => {
    expect(renderToStaticMarkup(<Button>Add</Button>)).toContain('type="button"');
  });

  it("can style a link", () => {
    const html = renderToStaticMarkup(
      <Button asChild>
        <a href="/dishes">Pick dishes</a>
      </Button>,
    );
    expect(html).toMatch(/^<a /);
    expect(html).toContain("bg-brand-700");
  });
});

describe("PlaceholderImage (DEC-34)", () => {
  it("shows the item's name on a colour that stays the same", () => {
    const html = renderToStaticMarkup(<PlaceholderImage name="Toor Dal" />);
    expect(html).toContain("Toor Dal");
    expect(html).toMatch(/bg-pastel-/);
    expect(renderToStaticMarkup(<PlaceholderImage name="Toor Dal" />)).toBe(html);
  });
});
