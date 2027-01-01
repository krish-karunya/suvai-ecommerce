import { Phone } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { telHref, whatsappHref } from "@/shared/contact";
import type { ShopInfo } from "@/shared/shop";
import { Skeleton } from "@/ui/components/loading";
import { SearchBar } from "@/ui/components/search-bar";
import { Wordmark } from "@/ui/components/wordmark";

import { AccountMenu } from "./account-menu";
import { ContactLink } from "./contact-link";
import { HeaderCartLink } from "./header-cart-link";
import { ShopStatusText } from "./shop-status-text";

/**
 * Green status strip plus the white header row, from 1024 px (design system: DesktopHeader).
 * Without `shop` the strip has no status and the contact links wait: it is `loading`, or it
 * couldn't be read.
 */
export function DesktopHeader({ shop, loading = false }: { shop: ShopInfo | null; loading?: boolean }) {
  const phone = shop?.profile.phone ?? null;
  const whatsapp = shop?.profile.whatsapp ?? null;
  return (
    <>
      <div className="hidden bg-brand-700 text-caption font-semibold text-white on-dark lg:block">
        <div className="page-width flex min-h-9 items-center gap-6">
          {shop ? (
            <ShopStatusText shop={shop} />
          ) : (
            <span className="mr-auto">{loading ? <Skeleton className="h-3 w-56 bg-white/25" /> : null}</span>
          )}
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
          <Suspense>
            <AccountMenu variant="desktop" />
          </Suspense>
          <HeaderCartLink />
        </div>
      </header>
    </>
  );
}
