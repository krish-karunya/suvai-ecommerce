"use client";

import { z } from "zod";

import { ApiError, callApi } from "@/ui/lib/api";

export const ADMIN_LOGIN = "/admin/login";
export const ADMIN_PASSWORD = "/admin/password";

/**
 * Opens a page with a full load. After signing in or out, nothing that the browser
 * remembered from before may be shown.
 */
export function openFresh(path: string): void {
  window.location.assign(path);
}

/**
 * Sends the admin to log in, or to choose a password, when that is why a call failed.
 * Returns whether it did.
 */
export function handleAdminSignInError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.code === "UNAUTHENTICATED" || error.code === "SESSION_ENDED") {
    openFresh(ADMIN_LOGIN);
    return true;
  }
  if (error.code === "PASSWORD_CHANGE_REQUIRED") {
    openFresh(ADMIN_PASSWORD);
    return true;
  }
  return false;
}

export async function signOutAdmin(): Promise<void> {
  try {
    await callApi({
      area: "admin",
      path: "/api/admin/auth/logout",
      method: "POST",
      response: z.undefined(),
    });
  } catch (error) {
    // An ended session is what we wanted. Anything else means the admin is still signed in.
    if (!handleAdminSignInError(error)) {
      throw error;
    }
  }
  openFresh(ADMIN_LOGIN);
}
