"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const FLASH_MS = 8_000;

/**
 * A short note after a change, at the bottom of the screen: "Saved · change logged by …".
 * It goes away by itself, or with ×. Above the phone's bottom bar.
 */
export function Flash({ message, onDismiss }: { message: string | undefined; onDismiss: () => void }) {
  useEffect(() => {
    if (message === undefined) {
      return;
    }
    const timer = window.setTimeout(onDismiss, FLASH_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [message, onDismiss]);

  if (message === undefined) {
    return null;
  }
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 py-1.5 pr-1.5 pl-5 text-caption font-bold text-white shadow-md lg:bottom-6"
    >
      <span>{message}</span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** The message to show, and a stable way to clear it. */
export function useFlash(): [string | undefined, (message: string | undefined) => void, () => void] {
  const [message, setMessage] = useState<string>();
  const clear = useCallback(() => {
    setMessage(undefined);
  }, []);
  return [message, setMessage, clear];
}
