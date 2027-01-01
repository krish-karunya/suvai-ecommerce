import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { PENDING_COOKIE, readPendingSignUp } from "@/server/auth/google";
import { safeReturnTo } from "@/shared/return-to";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/loading";
import { GoogleSignUpForm } from "@/ui/shop/google-sign-up-form";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "One last step", robots: { index: false } };

/** C11 Finish Google sign-up (FR-047). Reached only from Google's callback (API-018). */
export default function GoogleSignUpPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <PendingGoogleSignUp />
    </Suspense>
  );
}

/** Reads the 10-minute note the callback left; without it there is nothing to finish. */
async function PendingGoogleSignUp() {
  const pending = await readPendingSignUp((await cookies()).get(PENDING_COOKIE)?.value);
  if (!pending) {
    return (
      <>
        <div>
          <h1 className="font-display text-h1">Please start again</h1>
          <p className="mt-1 text-ink-600">
            Adding your mobile number took more than 10 minutes, so Google sign-in has to start again.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/login">Back to log in</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      <div>
        <h1 className="font-display text-h1">One last step</h1>
        <p className="mt-1 text-ink-600">
          Signed in with Google as <span className="font-bold text-ink-900">{maskEmail(pending.email)}</span>
        </p>
        <p className="mt-1 text-ink-600">Add your mobile number so the shop can call you about deliveries.</p>
      </div>
      <GoogleSignUpForm name={pending.name} returnTo={safeReturnTo(pending.returnTo, "/")} />
    </>
  );
}

/** "lakshmi•••@gmail.com": enough for the customer to recognise the account (C11). */
function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const shown = local.slice(0, Math.min(7, Math.max(1, Math.floor(local.length / 2))));
  return `${shown}•••@${domain}`;
}
