"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

import { meSchema, type Me } from "@/shared/schemas/customer";
import { ApiError, callApi } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";
import { finishProgress, startProgress } from "@/ui/lib/progress";

/** Who is signed in. Pages are pre-built for everyone, so the browser asks (architecture §3). */
export type CustomerState = { status: "loading" } | { status: "ready"; me: Me };

const LOADING: CustomerState = { status: "loading" };
const SIGNED_OUT: CustomerState = { status: "ready", me: { signedIn: false } };

let state: CustomerState = LOADING;
let asked = false;
const listeners = new Set<() => void>();

/** One question per page load, however many parts of the page want to know. */
async function ask(): Promise<void> {
  try {
    state = {
      status: "ready",
      me: await callApi({ area: "shop", path: "/api/auth/me", response: meSchema }),
    };
  } catch {
    // The session is over, or the shop can't be reached. Both work like a signed-out visit.
    state = SIGNED_OUT;
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    void ask();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useCustomer(): CustomerState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}

/** Ends the session on this device (FR-048). The cart and meal plan stay. */
export async function logOutCustomer(): Promise<void> {
  startProgress();
  try {
    await callApi({ area: "shop", path: "/api/auth/logout", method: "POST", response: z.undefined() });
  } catch (error) {
    const isOver =
      error instanceof ApiError && (error.code === "SESSION_ENDED" || error.code === "UNAUTHENTICATED");
    if (!isOver) {
      finishProgress();
      throw error;
    }
  }
  openFresh("/");
}
