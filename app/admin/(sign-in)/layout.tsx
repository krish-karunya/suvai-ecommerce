import { Wordmark } from "@/ui/components/wordmark";

import type { ReactNode } from "react";

/** Frame of the pages outside the panel (A01): a green side on laptops, and a white card. */
export default function AdminSignInLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="grid min-h-dvh gap-6 p-4 lg:grid-cols-2 lg:p-6">
      <div className="hidden flex-col justify-end rounded-xl bg-linear-to-b from-brand-700 to-brand-900 p-10 text-white lg:flex">
        <Wordmark className="text-[3.5rem]" />
        <p className="mt-4 text-body font-bold tracking-[1px]">SHOP ADMIN</p>
        <p className="mt-2.5 text-brand-100">Orders, stock, dishes and recipes — in one place.</p>
      </div>
      <main className="flex flex-col items-center justify-center gap-6">
        <div className="text-center text-brand-700 lg:hidden">
          <Wordmark className="text-[2.25rem]" />
          <p className="mt-1 text-caption font-bold tracking-[1px]">SHOP ADMIN</p>
        </div>
        <div className="flex w-full max-w-105 flex-col gap-4 rounded-xl bg-surface p-6 shadow-sm lg:p-9">
          {children}
        </div>
      </main>
    </div>
  );
}
