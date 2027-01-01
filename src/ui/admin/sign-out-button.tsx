"use client";

import { useState, type ComponentProps } from "react";

import { messageOf } from "@/ui/lib/api";

import { signOutAdmin } from "./admin-session";

export function SignOutButton({ children = "Sign out", ...props }: ComponentProps<"button">) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      onClick={() => {
        setBusy(true);
        signOutAdmin().catch((error: unknown) => {
          setBusy(false);
          window.alert(messageOf(error));
        });
      }}
      {...props}
    >
      {busy ? "Signing out…" : children}
    </button>
  );
}
