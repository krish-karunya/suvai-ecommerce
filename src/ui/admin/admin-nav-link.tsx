"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/ui/lib/cn";

import { isActiveAdminItem } from "./admin-nav";

import type { ReactNode } from "react";

interface AdminNavLinkProps {
  href: string;
  className?: string;
  activeClassName: string;
  children: ReactNode;
}

/** A menu link that knows whether its section is open. */
export function AdminNavLink({ href, className, activeClassName, children }: AdminNavLinkProps) {
  const active = isActiveAdminItem(usePathname(), href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(className, active && activeClassName)}
    >
      {children}
    </Link>
  );
}
