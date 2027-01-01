import { Suspense, type ReactNode } from "react";

import { getShopInfo, getTopCategories } from "@/server/shop/shop-info";
import { SkipLink } from "@/ui/components/skip-link";
import { CategoryBar } from "@/ui/shop/category-bar";
import { DesktopHeader } from "@/ui/shop/desktop-header";
import { Footer } from "@/ui/shop/footer";
import { MobileDock } from "@/ui/shop/mobile-dock";
import { FooterSlot, ShellSlot } from "@/ui/shop/shell-slot";

/**
 * Frame of every customer page. Each page adds its own phone header through ShopPage. The
 * shop's details are read per visit (FR-023 AC-1), inside <Suspense>, so the rest of each
 * page stays pre-built (ADR-008).
 */
export default async function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  const categories = await getTopCategories();

  return (
    <div className="flex min-h-dvh flex-col lg:text-body-lg">
      <SkipLink />
      <ShellSlot part="desktopHeader">
        <Suspense fallback={<DesktopHeader shop={null} />}>
          <ShopHeader />
        </Suspense>
      </ShellSlot>
      <ShellSlot part="categoryBar">
        <CategoryBar categories={categories} />
      </ShellSlot>
      {children}
      <FooterSlot>
        <Suspense>
          <ShopFooter categories={categories} />
        </Suspense>
      </FooterSlot>
      <Suspense>
        <MobileDock />
      </Suspense>
    </div>
  );
}

async function ShopHeader() {
  return <DesktopHeader shop={await getShopInfo()} />;
}

async function ShopFooter({ categories }: { categories: Awaited<ReturnType<typeof getTopCategories>> }) {
  return <Footer shop={await getShopInfo()} categories={categories} />;
}
