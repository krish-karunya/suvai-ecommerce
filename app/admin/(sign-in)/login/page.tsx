import { Suspense } from "react";

import { LoginForm } from "@/ui/admin/login-form";
import { AdminLoginSkeleton } from "@/ui/admin/page-skeletons";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in" };

/** A01 Admin login (FR-021). */
export default function AdminLoginPage() {
  return (
    <>
      <div>
        <h1 className="font-display text-h1 lg:text-display-lg">Sign in</h1>
        <p className="mt-1 text-ink-600">For the shop owner and family only</p>
      </div>
      <Suspense fallback={<AdminLoginSkeleton />}>
        <LoginForm />
      </Suspense>
      <div className="text-center text-ink-600">
        <p className="text-label font-normal text-balance">Forgot password? Ask another admin to reset it.</p>
        <p className="mt-1.5 text-caption font-normal">You are signed out after 12 hours without use.</p>
      </div>
    </>
  );
}
