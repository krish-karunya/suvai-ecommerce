import { ArrowLeft, CookingPot, ShoppingBasket, Sprout } from "lucide-react";
import Link from "next/link";

import { MAIN_CONTENT_ID } from "@/ui/components/skip-link";
import { Wordmark } from "@/ui/components/wordmark";

import type { ReactNode } from "react";

const PICTURES = [
  { icon: Sprout, tint: "bg-pastel-butter" },
  { icon: CookingPot, tint: "bg-pastel-peach" },
  { icon: ShoppingBasket, tint: "bg-pastel-sky" },
];

/**
 * Frame of the log-in and sign-up pages (C09, C10): a green band above the form on phones,
 * beside it on laptops. Real shop photos take its place later (DD-07).
 */
export default function SignInLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main
      id={MAIN_CONTENT_ID}
      tabIndex={-1}
      className="flex flex-1 flex-col outline-none lg:page-width lg:max-w-280 lg:py-9"
    >
      <div className="flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-[minmax(0,1fr)_30rem] lg:overflow-hidden lg:rounded-xl lg:bg-surface lg:shadow-sm">
        <div className="relative flex h-32 items-center justify-center bg-brand-100 pb-4 lg:h-auto lg:min-h-150 lg:pb-32">
          <Link
            href="/"
            aria-label="Back to the shop"
            className="absolute top-2.5 left-2.5 flex size-11 items-center justify-center rounded-full bg-surface lg:hidden"
          >
            <ArrowLeft className="size-5.5" aria-hidden />
          </Link>
          <div aria-hidden className="flex gap-3 text-brand-700 lg:gap-5">
            {PICTURES.map(({ icon: Icon, tint }) => (
              <span
                key={tint}
                className={`flex size-14 items-center justify-center rounded-full lg:size-28 ${tint}`}
              >
                <Icon className="size-7 lg:size-13" strokeWidth={1.5} />
              </span>
            ))}
          </div>
          <div className="absolute inset-x-8 bottom-8 hidden rounded-lg bg-surface px-5 py-4.5 lg:block">
            <p className="font-display text-h2">Cook it. We pack it.</p>
            <p className="text-ink-600">Pick a dish and servings — your grocery list is ready in seconds.</p>
          </div>
        </div>
        <div className="relative -mt-5.5 flex flex-col gap-3.5 rounded-t-xl bg-cream-050 px-5 pt-5.5 pb-8 md:mx-auto md:w-full md:max-w-120 lg:mx-0 lg:mt-0 lg:rounded-none lg:bg-surface lg:px-11 lg:py-10">
          <Link href="/" aria-label="SUVAI home" className="self-start text-brand-700 lg:hidden">
            <Wordmark className="text-h2" />
          </Link>
          {children}
        </div>
      </div>
    </main>
  );
}
