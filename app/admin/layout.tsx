import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Shop admin", template: "%s · SUVAI admin" },
  robots: { index: false, follow: false },
};

/** Everything under /admin: kept out of search engines. */
export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
