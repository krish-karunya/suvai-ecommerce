import Link from "next/link";
import { Suspense } from "react";

import { currentAdminChangingPassword } from "@/server/auth/current-admin";
import { AdminPasswordSkeleton } from "@/ui/admin/page-skeletons";
import { PasswordForm } from "@/ui/admin/password-form";
import { SignOutButton } from "@/ui/admin/sign-out-button";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Set a new password" };

const LINK = "flex min-h-11 items-center self-center px-2 text-label text-brand-700 hover:underline";

/** First sign-in with a temporary password, or changing your own (FR-021, FR-022 AC-2). */
export default function AdminPasswordPage() {
  return (
    <>
      <h1 className="font-display text-h1">Set a new password</h1>
      <Suspense fallback={<AdminPasswordSkeleton />}>
        <PasswordChange />
      </Suspense>
    </>
  );
}

async function PasswordChange() {
  const { name, mustChangePassword } = await currentAdminChangingPassword();
  return (
    <>
      <p className="text-ink-600">
        {mustChangePassword
          ? `Welcome, ${name}. Replace the temporary password with your own to continue.`
          : "Your other devices will be signed out."}
      </p>
      <PasswordForm isTemporary={mustChangePassword} />
      {mustChangePassword ? (
        <SignOutButton className={LINK} />
      ) : (
        <Link href="/admin" className={LINK}>
          Cancel
        </Link>
      )}
    </>
  );
}
