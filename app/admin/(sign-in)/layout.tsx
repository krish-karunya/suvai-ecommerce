import Image from "next/image";

import { Wordmark } from "@/ui/components/wordmark";

import type { ReactNode } from "react";

/**
 * Frame of the pages outside the panel (A01): the shop picture is a band above the card on
 * phones and tablets, and the green side on laptops. The drawing is SUVAI's own (DD-09).
 */
export default function AdminSignInLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="grid min-h-dvh content-start gap-5 p-4 md:p-6 lg:grid-cols-2 lg:content-stretch lg:gap-6">
      <div className="relative flex h-40 flex-col justify-center overflow-hidden rounded-xl bg-brand-900 p-5 text-white md:h-52 md:p-8 lg:h-auto lg:justify-end lg:p-10">
        <div className="absolute inset-y-0 right-0 w-3/5 md:w-1/2 lg:inset-0 lg:w-full">
          <Image
            src="/illustrations/admin-scene.svg"
            alt=""
            fill
            preload
            unoptimized
            sizes="(min-width: 64rem) 50vw, 60vw"
            className="object-cover object-[50%_32%] lg:object-top"
          />
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-brand-900 to-transparent lg:hidden"
          />
        </div>
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 hidden h-1/2 bg-linear-to-t from-brand-900 via-brand-900/75 to-transparent lg:block"
        />
        <div className="relative max-w-[45%] md:max-w-[50%] lg:max-w-none">
          <Wordmark className="text-[2.25rem] lg:text-[3.5rem]" />
          <p className="mt-1 text-caption font-bold tracking-[1px] lg:mt-4 lg:text-body">SHOP ADMIN</p>
          <p className="mt-2.5 hidden text-brand-100 md:block">
            Orders, stock, dishes and recipes — in one place.
          </p>
        </div>
      </div>
      <main className="flex flex-col items-center justify-center gap-6 md:pb-6">
        <div className="flex w-full max-w-105 flex-col gap-4 rounded-xl bg-surface p-6 shadow-sm lg:p-9">
          {children}
        </div>
      </main>
    </div>
  );
}
