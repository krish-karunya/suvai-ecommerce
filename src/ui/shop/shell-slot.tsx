"use client";

import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { DEFAULT_PARTS, shellPartsFor, type ShellParts } from "./shell-rules";

type SlotPart = Exclude<keyof ShellParts, "footer">;

interface ShellSlotProps {
  part: SlotPart;
  children: ReactNode;
}

/**
 * Shows its children only on pages whose screen has this part. Reading the path can
 * suspend while a page with an unknown URL is pre-built; the usual layout shows until then.
 */
export function ShellSlot(props: ShellSlotProps) {
  return (
    <Suspense fallback={DEFAULT_PARTS[props.part] ? props.children : null}>
      <SlotContent {...props} />
    </Suspense>
  );
}

function SlotContent({ part, children }: ShellSlotProps) {
  return shellPartsFor(usePathname())[part] ? children : null;
}

/** The footer shows everywhere, on desktop only, or not at all, depending on the page. */
export function FooterSlot({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="hidden lg:block">{children}</div>}>
      <FooterContent>{children}</FooterContent>
    </Suspense>
  );
}

function FooterContent({ children }: { children: ReactNode }) {
  const { footer } = shellPartsFor(usePathname());
  if (footer === "nowhere") {
    return null;
  }
  return <div className={footer === "desktop" ? "hidden lg:block" : undefined}>{children}</div>;
}
