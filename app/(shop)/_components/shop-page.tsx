import { Suspense, type ReactNode } from "react";

import { getShopInfo } from "@/server/shop/shop-info";
import { FallbackOnError } from "@/ui/components/fallback-on-error";
import { MAIN_CONTENT_ID } from "@/ui/components/skip-link";
import { cn } from "@/ui/lib/cn";
import { MobileHomeHeader, MobilePageHeader } from "@/ui/shop/mobile-header";
import { ShopStatusBanner, ShopStatusBannerPlaceholder } from "@/ui/shop/shop-status-banner";

interface ShopPageProps {
  /** Title in the phone header. Leave out on the home page, which shows the wordmark. */
  title?: string;
  backHref?: string;
  /** One action on the right of the phone header. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A customer page: the phone header, the shop status and the page content. */
export function ShopPage({ title, backHref, action, className, children }: ShopPageProps) {
  return (
    <>
      {title === undefined ? (
        <MobileHomeHeader />
      ) : (
        <MobilePageHeader title={title} backHref={backHref} action={action} />
      )}
      <FallbackOnError fallback={null}>
        <Suspense fallback={<ShopStatusBannerPlaceholder />}>
          <StatusBanner />
        </Suspense>
      </FallbackOnError>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className={cn("page-width flex-1 py-4 outline-none lg:py-8", className)}
      >
        {children}
      </main>
    </>
  );
}

async function StatusBanner() {
  return <ShopStatusBanner shop={await getShopInfo()} />;
}
