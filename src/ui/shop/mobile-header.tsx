import { ArrowLeft, CircleUserRound, MapPin } from "lucide-react";
import Link from "next/link";

import { Chip } from "@/ui/components/chip";
import { Wordmark } from "@/ui/components/wordmark";

import type { ReactNode } from "react";

const ICON_BUTTON = "flex size-11 shrink-0 items-center justify-center";

/** Phone header of the home page: wordmark, town and account. */
export function MobileHomeHeader() {
  return (
    <header className="flex h-14 items-center gap-2 bg-surface pr-1.5 pl-4 md:pr-5.5 md:pl-8 lg:hidden">
      <Link href="/" aria-label="SUVAI home" className="text-brand-700">
        <Wordmark />
      </Link>
      <Chip tone="green" className="gap-1">
        <MapPin className="size-3.5" aria-hidden />
        Arni
      </Chip>
      <Link href="/account" aria-label="Account" className={`ml-auto ${ICON_BUTTON}`}>
        <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden />
      </Link>
    </header>
  );
}

interface MobilePageHeaderProps {
  title: string;
  /** Where the back arrow goes. Main sections such as Dishes have none. */
  backHref?: string | undefined;
  /** One action on the right, such as "Clear cart". */
  action?: ReactNode;
}

/** Phone header of every other page: back arrow, page title and at most one action. */
export function MobilePageHeader({ title, backHref, action }: MobilePageHeaderProps) {
  return (
    <header className="flex h-14 items-center gap-1 bg-surface pr-2 pl-1 md:pr-8 md:pl-5 lg:hidden">
      {backHref ? (
        <Link href={backHref} aria-label="Back" className={ICON_BUTTON}>
          <ArrowLeft className="size-5.5" aria-hidden />
        </Link>
      ) : (
        <span className="w-3" />
      )}
      <h1 className="truncate font-display text-h2">{title}</h1>
      {action ? <div className="ml-auto flex shrink-0 items-center">{action}</div> : null}
    </header>
  );
}
