"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

/**
 * Reads the page's data again after a change. `refreshing` is true until the new data is on
 * the screen, so the old data can be shown as out of date meanwhile.
 */
export function useRefresh(): { refreshing: boolean; refresh: () => void } {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const refresh = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);
  return { refreshing, refresh };
}
