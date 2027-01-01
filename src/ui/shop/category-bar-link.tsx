"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/ui/lib/cn";

import { isInSection } from "./shop-nav";

/** A main section link that lights up while the visitor is in that section. */
export function CategoryBarLink({ href, children }: { href: string; children: string }) {
  const pathname = usePathname();
  return (
    <Link
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      className={cn("py-2.5 hover:text-brand-700", isInSection(pathname, href) && "text-brand-700")}
    >
      {children}
    </Link>
  );
}
