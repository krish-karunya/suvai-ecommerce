"use client";

import { openFresh } from "@/ui/lib/open-fresh";

import { PasswordForm } from "./password-form";

interface NewPasswordProps {
  hasPassword: boolean;
  isTemporary: boolean;
}

/** The page form: a temporary password is replaced first; then the shop opens as usual. */
export function NewPassword({ hasPassword, isTemporary }: NewPasswordProps) {
  return (
    <section className="mx-auto flex max-w-120 flex-col gap-4 rounded-lg bg-surface p-5 shadow-sm lg:p-8">
      <div>
        <h1 className="font-display text-h1">
          {isTemporary ? "Choose your own password" : "Change password"}
        </h1>
        <p className="mt-1 text-ink-600">
          {isTemporary
            ? "You logged in with a temporary password from the shop. Choose a new one to continue."
            : "Your other devices will be logged out."}
        </p>
      </div>
      <PasswordForm
        hasPassword={hasPassword}
        isTemporary={isTemporary}
        page="/account/password"
        onDone={() => {
          openFresh(isTemporary ? "/" : "/account?tab=security");
        }}
      />
    </section>
  );
}
