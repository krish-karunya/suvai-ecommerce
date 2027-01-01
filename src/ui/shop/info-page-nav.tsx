import Link from "next/link";

import type { InfoPageSlug } from "@/shared/shop";
import { cn } from "@/ui/lib/cn";

import { INFO_LINKS } from "./shop-nav";

/** The page switcher of C19: a row of pills on phones, a list on laptops. */
export function InfoPageNav({ current }: { current: InfoPageSlug }) {
  return (
    <nav
      aria-label="Help and policies"
      className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0"
    >
      <ul className="flex gap-2 lg:flex-col lg:gap-1 lg:rounded-lg lg:bg-surface lg:p-2 lg:shadow-sm">
        {INFO_LINKS.map(({ href, label }) => (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              aria-current={href === `/info/${current}` ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full px-4 text-label whitespace-nowrap lg:rounded-md",
                href === `/info/${current}`
                  ? "bg-brand-100 font-extrabold text-brand-700"
                  : "bg-surface inset-ring inset-ring-line-200 hover:bg-brand-100 lg:inset-ring-0",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
