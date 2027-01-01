import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/ui/components/button";
import { CountBadge } from "@/ui/components/count-badge";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { Markdown } from "@/ui/components/markdown";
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

describe("Button", () => {
  it("keeps its colours and shows a spinner while it is busy, and can't be used twice", () => {
    const html = renderToStaticMarkup(<Button busy>Saving…</Button>);
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("animate-spin");
    expect(html).toContain("bg-brand-700");
    expect(html).not.toContain("disabled:bg-line-200");
  });

  it("turns grey when it can't be used for another reason", () => {
    const html = renderToStaticMarkup(<Button disabled>Save</Button>);
    expect(html).toContain("disabled:bg-line-200");
    expect(html).not.toContain("aria-busy");
    expect(html).not.toContain("animate-spin");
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
    const opening = { hours: [], holidays: [], sameDayCutoff: "18:00", paused: false, pauseMessage: null };
    const html = renderToStaticMarkup(<ShopStatusBanner shop={{ opening, status: { state, message } }} />);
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

describe("Markdown (FR-020)", () => {
  it("shows headings, lists, tables and links from the Settings text", () => {
    const html = renderToStaticMarkup(
      <Markdown>
        {
          "## Areas\n\n- Same day\n\n| Area | Charge |\n|---|---|\n| Gandhi Nagar | ₹25 |\n\n[Call](tel:+914173222333)"
        }
      </Markdown>,
    );
    expect(html).toContain("<h2");
    expect(html).toContain("<li>Same day</li>");
    expect(html).toContain("<td");
    expect(html).toContain('href="tel:+914173222333"');
    expect(html).not.toContain('target="_blank"');
  });

  it("never turns the text into HTML or pictures", () => {
    const html = renderToStaticMarkup(
      <Markdown>
        {'<script>alert(1)</script>\n\n<b onclick="x">bold</b>\n\n![logo](https://example.com/a.png)'}
      </Markdown>,
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("<img");
  });

  it("opens other sites in a new tab", () => {
    expect(renderToStaticMarkup(<Markdown>{"[FSSAI](https://foscos.fssai.gov.in)"}</Markdown>)).toContain(
      'rel="noopener noreferrer"',
    );
  });
});
