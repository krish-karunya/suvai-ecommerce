import { Suspense } from "react";

import { Skeleton } from "@/ui/components/loading";
import { SignUpForm } from "@/ui/shop/sign-up-form";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

/** C10 Sign up (FR-046). "Continue with Google" joins it in TASK-009. */
export default function SignUpPage() {
  return (
    <>
      <div>
        <h1 className="font-display text-h1">Create your account</h1>
        <p className="mt-1 text-ink-600">Needed only when you place an order</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SignUpForm />
      </Suspense>
    </>
  );
}
