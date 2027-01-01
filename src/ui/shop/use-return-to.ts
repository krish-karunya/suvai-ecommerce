"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { safeReturnTo } from "@/shared/return-to";
import { openFresh } from "@/ui/lib/open-fresh";

import { useCustomer } from "./use-customer";

/**
 * For the log-in and sign-up pages: where to go afterwards, and whether to wait because
 * the visitor may be signed in already. Someone who is gets sent on at once.
 */
export function useReturnTo(): { returnTo: string; checking: boolean } {
  const wanted = useSearchParams().get("returnTo");
  const returnTo = safeReturnTo(wanted, "/");
  const customer = useCustomer();
  const signedIn = customer.status === "ready" && customer.me.signedIn;

  useEffect(() => {
    if (signedIn) {
      openFresh(returnTo);
    }
  }, [signedIn, returnTo]);

  return { returnTo, checking: signedIn || (customer.status === "loading" && wanted !== null) };
}
