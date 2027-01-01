import Link from "next/link";

import { Button } from "@/ui/components/button";
import { SearchBar } from "@/ui/components/search-bar";

import { ShopPage } from "./_components/shop-page";

// Opening of the home page. TASK-019 adds the dish and grocery sections (C01, FR-001).
export default function HomePage() {
  return (
    <ShopPage>
      <SearchBar className="lg:hidden" />
      <section className="mt-6 flex flex-col items-start gap-4 rounded-xl bg-surface p-5 shadow-sm lg:mt-0 lg:gap-5 lg:p-12">
        <h1 className="font-display text-display-lg lg:text-display-xl">
          What shall we <span className="text-brand-700">cook</span> today?
        </h1>
        <p className="max-w-120 text-ink-600">
          Pick a dish and the number of servings. We&apos;ll make the grocery list for you — or shop any
          product directly.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/dishes">Pick dishes</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/products">Shop groceries</Link>
          </Button>
        </div>
      </section>
    </ShopPage>
  );
}
