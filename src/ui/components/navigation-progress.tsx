"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import {
  finishProgress,
  isInProgress,
  onProgressChange,
  opensAnotherPage,
  startProgress,
} from "@/ui/lib/progress";

/**
 * Thin bar at the top of the screen from the tap on a link until the next page shows. It
 * waits a moment before it appears, so pages that open at once don't flash it.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const active = useSyncExternalStore(onProgressChange, isInProgress, () => false);

  useEffect(finishProgress, [pathname, search]);

  useEffect(() => {
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    // "Back" can bring a page back exactly as it was left, bar included.
    window.addEventListener("pageshow", finishProgress);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", finishProgress);
    };
  }, []);

  return active ? (
    <div
      aria-hidden
      data-testid="navigation-progress"
      className="fixed inset-x-0 top-0 z-50 h-1 origin-left animate-progress bg-turmeric-500"
    />
  ) : null;
}

function onClick(event: MouseEvent): void {
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  const opensHere =
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  if (
    link?.href &&
    opensHere &&
    (link.target === "" || link.target === "_self") &&
    !link.hasAttribute("download") &&
    opensAnotherPage(link.href, window.location.href)
  ) {
    startProgress();
  }
}

/** Search opens a page through a form (`next/form`). Forms that save have no address. */
function onSubmit(event: SubmitEvent): void {
  const form = event.target;
  const action = form instanceof HTMLFormElement ? form.getAttribute("action") : null;
  if (form instanceof HTMLFormElement && action) {
    const query = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      query.append(name, typeof value === "string" ? value : value.name);
    }
    if (opensAnotherPage(`${action}?${query.toString()}`, window.location.href)) {
      startProgress();
    }
  }
}
