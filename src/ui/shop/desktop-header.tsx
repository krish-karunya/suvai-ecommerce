import { CircleUserRound, Phone } from "lucide-react";
import Link from "next/link";

import { telHref, whatsappHref } from "@/shared/contact";
import type { ShopInfo, ShopState } from "@/shared/shop";
import { Dot } from "@/ui/components/chip";
import { SearchBar } from "@/ui/components/search-bar";
import { Wordmark } from "@/ui/components/wordmark";

import { ContactLink } from "./contact-link";
import { HeaderCartLink } from "./header-cart-link";

const DOT: Record<ShopState, string> = {
  OPEN: "bg-turmeric-500",
  CLOSED: "bg-line-300",
  PAUSED: "bg-tomato-500",
};

/** Green status strip plus the white header row, from 1024 px (design system: DesktopHeader). */
export function DesktopHeader({ shop }: { shop: ShopInfo }) {
  const { phone, whatsapp } = shop.profile;
  return (
    <>
      <div className="hidden bg-brand-700 text-caption font-semibold text-white on-dark lg:block">
        <div className="page-width flex min-h-9 items-center gap-6">
          <p role="status" className="mr-auto flex items-center gap-1.5">
            <Dot className={DOT[shop.status.state]} />
            {shop.status.message}
          </p>
          <span className="flex items-center gap-1.5">
            <Phone className="size-3.5" aria-hidden />
            <span>
              <ContactLink href={phone && telHref(phone)} className="hover:underline">
                Call
              </ContactLink>{" "}
              or{" "}
              <ContactLink href={whatsapp && whatsappHref(whatsapp)} className="hover:underline">
                WhatsApp
              </ContactLink>{" "}
              the shop
            </span>
          </span>
          <Link href="/my-orders" className="hover:underline">
            Track order
          </Link>
        </div>
      </div>

      <header className="hidden border-b border-line-200 bg-surface lg:block">
        <div className="page-width flex h-18 items-center gap-8">
          <Link href="/" aria-label="SUVAI home" className="text-brand-700">
            <Wordmark className="text-[2rem]" />
          </Link>
          <SearchBar className="mr-auto max-w-140 flex-1 bg-cream-050 shadow-none inset-ring inset-ring-line-200" />
          <Link href="/account" className="flex min-h-11 items-center gap-2">
            <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
            <span className="flex flex-col">
              <span className="text-tiny font-normal text-ink-600">Log in</span>
              <b className="text-body leading-4 font-bold">Account</b>
            </span>
          </Link>
          <HeaderCartLink />
        </div>
      </header>
    </>
  );
}
