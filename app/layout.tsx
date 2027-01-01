import { fontVariables } from "@/ui/fonts";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SUVAI", template: "%s · SUVAI" },
  description: "Pick Indian dishes, get one grocery list, and order from your local shop. Pay on delivery.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the bottom bars reach the edge of phones with a home indicator.
  viewportFit: "cover",
  themeColor: "#1f6b3a",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
