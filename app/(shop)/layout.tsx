import { Suspense, type ReactNode } from "react";

import { getNavCategories, getShopInfo } from "@/server/shop/shop-info";
import { FallbackOnError } from "@/ui/components/fallback-on-error";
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
export default function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col lg:text-body-lg">
      <SkipLink />
      <ShellSlot part="desktopHeader">
        <FallbackOnError fallback={<DesktopHeader shop={null} />}>
          <Suspense fallback={<DesktopHeader shop={null} loading />}>
            <ShopHeader />
          </Suspense>
        </FallbackOnError>
      </ShellSlot>
      <ShellSlot part="categoryBar">
        <FallbackOnError fallback={<CategoryBar categories={[]} />}>
          <Suspense fallback={<CategoryBar categories={null} />}>
            <ShopCategoryBar />
          </Suspense>
        </FallbackOnError>
      </ShellSlot>
      {children}
      <FooterSlot>
        <FallbackOnError fallback={null}>
          <Suspense fallback={<Footer shop={null} categories={null} />}>
            <ShopFooter />
          </Suspense>
        </FallbackOnError>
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

async function ShopCategoryBar() {
  return <CategoryBar categories={await getNavCategories()} />;
}

async function ShopFooter() {
  const [shop, categories] = await Promise.all([getShopInfo(), getNavCategories()]);
  return <Footer shop={shop} categories={categories} />;
}
