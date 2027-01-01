import { Suspense, type ReactNode } from "react";

import { getShopInfo, getTopCategories } from "@/server/shop/shop-info";
import { SkipLink } from "@/ui/components/skip-link";
import { CategoryBar } from "@/ui/shop/category-bar";
import { DesktopHeader } from "@/ui/shop/desktop-header";
import { Footer } from "@/ui/shop/footer";
import { MobileDock } from "@/ui/shop/mobile-dock";
import { FooterSlot, ShellSlot } from "@/ui/shop/shell-slot";

/** Frame of every customer page. Each page adds its own phone header through ShopPage. */
export default async function ShopLayout({ children }: Readonly<{ children: ReactNode }>) {
  const [shop, categories] = await Promise.all([getShopInfo(), getTopCategories()]);

  return (
    <div className="flex min-h-dvh flex-col lg:text-body-lg">
      <SkipLink />
      <ShellSlot part="desktopHeader">
        <DesktopHeader shop={shop} />
      </ShellSlot>
      <ShellSlot part="categoryBar">
        <CategoryBar categories={categories} />
      </ShellSlot>
      {children}
      <FooterSlot>
        <Footer shop={shop} categories={categories} />
      </FooterSlot>
      <Suspense>
        <MobileDock />
      </Suspense>
    </div>
  );
}
