import { Suspense } from "react";

import { Skeleton } from "@/ui/components/loading";
import { CustomerLoginForm } from "@/ui/shop/customer-login-form";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

/** C09 Log in (FR-048). "Continue with Google" joins it in TASK-009. */
export default function LoginPage() {
  return (
    <>
      <div>
        <h1 className="font-display text-h1">Welcome back</h1>
        <p className="mt-1 text-ink-600">Log in to place your order</p>
      </div>
      <Suspense fallback={<Skeleton className="h-72" />}>
        <CustomerLoginForm />
      </Suspense>
    </>
  );
}
