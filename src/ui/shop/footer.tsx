import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";

import { formatMobile, telHref, whatsappHref } from "@/shared/contact";
import type { CategoryLink, ShopInfo } from "@/shared/shop";
import { formatWeeklyHours } from "@/shared/shop-hours";
import { Skeleton } from "@/ui/components/loading";
import { Wordmark } from "@/ui/components/wordmark";
import { cn } from "@/ui/lib/cn";

import { ContactLink } from "./contact-link";
import { categoryHref, INFO_LINKS } from "./shop-nav";

import type { ReactNode } from "react";

const ABOUT = "Your family grocery shop in Arni, now online. Pick a dish — we'll pack the groceries.";
const FOOTER_CATEGORIES = 3;

interface FooterProps {
  /** Null while it loads. */
  shop: ShopInfo | null;
  /** Null while they load. */
  categories: readonly CategoryLink[] | null;
}

interface Contact {
  phone: ReactNode;
  address: ReactNode;
  hours: ReactNode;
  fssai: ReactNode;
  grievance: ReactNode;
}

function contactOf({ profile, hours, compliance }: ShopInfo): Contact {
  return {
    phone: profile.phone ? formatMobile(profile.phone) : "+91 [SHOP PHONE]",
    address: profile.address ?? "[SHOP ADDRESS], Arni",
    hours: formatWeeklyHours(hours),
    fssai: `FSSAI licence no. ${compliance.fssaiNumber ?? "[NUMBER]"}`,
    grievance: `Grievance officer: ${compliance.grievanceOfficer.designation ?? "Owner"}`,
  };
}

function Waiting({ className }: { className: string }) {
  return <Skeleton className={cn("inline-block h-3 bg-white/14 align-middle", className)} />;
}

const LOADING: Contact = {
  phone: <Waiting className="w-28" />,
  address: <Waiting className="w-36" />,
  hours: <Waiting className="w-52" />,
  fssai: <Waiting className="w-40" />,
  grievance: <Waiting className="w-36" />,
};

/** Shop details, policy links and the FSSAI number (FR-001 item 7, FR-019, FR-020). */
export function Footer({ shop, categories }: FooterProps) {
  const contact = shop ? contactOf(shop) : LOADING;
  const call = shop?.profile.phone ? telHref(shop.profile.phone) : null;
  const whatsapp = shop?.profile.whatsapp ? whatsappHref(shop.profile.whatsapp) : null;

  return (
    <footer className="bg-brand-900 text-white on-dark">
      {/* Phone and tablet */}
      <div className="flex flex-col gap-4.5 px-4 pt-7 pb-24 text-label font-normal text-white/82 md:px-8 lg:hidden">
        <div>
          <Wordmark className="text-white" />
          <p className="mt-1.5">{ABOUT}</p>
        </div>
        <div className="flex gap-2.5">
          <ContactLink href={call} className={PHONE_BUTTON}>
            <Phone className="size-4.5" strokeWidth={1.75} aria-hidden />
            Call shop
          </ContactLink>
          <ContactLink href={whatsapp} className={PHONE_BUTTON}>
            <MessageCircle className="size-4.5" strokeWidth={1.75} aria-hidden />
            WhatsApp
          </ContactLink>
        </div>
        <p className="leading-5.5">
          {contact.hours}
          <br />
          {contact.phone} · {contact.address}
        </p>
        <nav aria-label="Help" className="flex flex-wrap gap-x-4 text-white">
          {INFO_LINKS.map(({ short, href }) => (
            <Link key={href} href={href} className="flex min-h-11 items-center font-semibold">
              {short}
            </Link>
          ))}
        </nav>
        <p className="text-caption text-white/70">
          {contact.fssai} · {contact.grievance}
        </p>
      </div>

      {/* Desktop */}
      <div className="hidden lg:block">
        <div className="page-width grid grid-cols-[2fr_1fr_1fr_1.4fr] gap-8 pt-14 pb-7 text-body text-white/82">
          <div>
            <Wordmark className="text-[1.875rem] text-white" />
            <p className="mt-3 max-w-70 leading-6">{ABOUT}</p>
          </div>
          <nav aria-label="Shop">
            <FooterHeading>Shop</FooterHeading>
            <FooterLink href="/dishes">Dishes</FooterLink>
            {categories === null
              ? Array.from({ length: FOOTER_CATEGORIES }, (_, index) => (
                  <p key={index} className="leading-7">
                    <Waiting className="w-24" />
                  </p>
                ))
              : categories.slice(0, FOOTER_CATEGORIES).map(({ name, slug }) => (
                  <FooterLink key={slug} href={categoryHref(slug)}>
                    {name}
                  </FooterLink>
                ))}
          </nav>
          <nav aria-label="Help">
            <FooterHeading>Help</FooterHeading>
            {INFO_LINKS.map(({ label, href }) => (
              <FooterLink key={href} href={href}>
                {label}
              </FooterLink>
            ))}
          </nav>
          <div className="flex flex-col leading-7">
            <FooterHeading>Contact</FooterHeading>
            <span>
              <ContactLink href={call} className="hover:underline">
                {contact.phone}
              </ContactLink>{" "}
              ·{" "}
              <ContactLink href={whatsapp} className="hover:underline">
                WhatsApp
              </ContactLink>
            </span>
            <span>{contact.address}</span>
            <span>{contact.hours}</span>
            <span>{contact.grievance}</span>
          </div>
        </div>
        <div className="page-width">
          <div className="flex justify-between gap-6 border-t border-white/14 pt-4 pb-7 text-caption text-white/70">
            <span>{contact.fssai}</span>
            <span>Pay on delivery — cash or UPI at the door</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

const PHONE_BUTTON =
  "flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white/12 font-bold text-white";

function FooterHeading({ children }: { children: string }) {
  return <h2 className="mb-1.5 font-sans text-body font-bold text-white">{children}</h2>;
}

function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="block w-fit leading-7 hover:text-white hover:underline">
      {children}
    </Link>
  );
}
