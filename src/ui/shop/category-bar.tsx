import { CookingPot, LayoutGrid } from "lucide-react";
import Link from "next/link";

import type { CategoryLink } from "@/shared/shop";
import { Skeleton } from "@/ui/components/loading";

import { CategoryBarLink } from "./category-bar-link";
import { categoryHref } from "./shop-nav";

const LOADING_WIDTHS = ["w-20", "w-24", "w-22", "w-16", "w-22", "w-14"];

/**
 * Desktop row under the header: main sections, top product categories and the meal plan.
 * `categories` is null while they load.
 */
export function CategoryBar({ categories }: { categories: readonly CategoryLink[] | null }) {
  return (
    <nav aria-label="Categories" className="hidden border-b border-line-200 bg-surface lg:block">
      <div className="page-width flex h-12 items-center gap-6 text-body font-semibold">
        <Link
          href="/products"
          className="flex h-9 items-center gap-2 rounded-full bg-brand-700 px-4 text-white hover:bg-brand-800"
        >
          <LayoutGrid className="size-4.5" strokeWidth={1.75} aria-hidden />
          All categories
        </Link>
        <CategoryBarLink href="/">Home</CategoryBarLink>
        <CategoryBarLink href="/dishes">Dishes</CategoryBarLink>
        {categories === null
          ? LOADING_WIDTHS.map((width, index) => (
              <Skeleton key={index} aria-hidden className={`h-3.5 ${width}`} />
            ))
          : categories.map(({ name, slug }) => (
              <Link
                key={slug}
                href={categoryHref(slug)}
                className="py-2.5 whitespace-nowrap hover:text-brand-700"
              >
                {name}
              </Link>
            ))}
        <Link
          href="/meal-plan"
          className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-plum-100 px-3.5 text-plum-600"
        >
          <CookingPot className="size-4.5" strokeWidth={1.75} aria-hidden />
          Meal plan
        </Link>
      </div>
    </nav>
  );
}
