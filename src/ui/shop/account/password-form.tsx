"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  passwordChangeSchema,
  type PasswordChange,
  type PasswordChangeInput,
} from "@/shared/schemas/account";
import { okResponseSchema } from "@/shared/schemas/admin";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";

import { handleShopSignInError } from "../shop-session";

interface PasswordFormProps {
  /** False for a Google-only account, which sets its first password (FR-049 AC-3). */
  hasPassword: boolean;
  /** The shop's temporary password is the current one (FR-050). */
  isTemporary?: boolean;
  /** The page to come back to after logging in again. */
  page: string;
  onDone: () => void;
}

/** Change password, or "Set a password" (C18 Security, FR-049, FR-050 step 4). */
export function PasswordForm({ hasPassword, isTemporary = false, page, onDone }: PasswordFormProps) {
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, reset, formState } = useForm<
    PasswordChangeInput,
    unknown,
    PasswordChange
  >({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: hasPassword ? "" : null, newPassword: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = formState;

  async function save(values: PasswordChange) {
    setProblem(undefined);
    try {
      await callApi({
        area: "shop",
        path: "/api/account/password",
        method: "POST",
        body: values,
        response: okResponseSchema,
      });
      reset();
      onDone();
    } catch (error) {
      if (handleShopSignInError(error, page)) {
        return;
      }
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        const message = isTemporary
          ? "This is not the temporary password"
          : "This is not your current password";
        setError("currentPassword", { message }, { shouldFocus: true });
      } else if (error instanceof ApiError && error.fields.newPassword !== undefined) {
        setError("newPassword", { message: error.fields.newPassword }, { shouldFocus: true });
      } else {
        setProblem(messageOf(error));
      }
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(save)(event);
      }}
      className="flex flex-col gap-3.5 lg:max-w-120"
    >
      {hasPassword ? (
        <Field
          id="current-password"
          label={isTemporary ? "Temporary password from the shop" : "Current password"}
          error={errors.currentPassword?.message}
        >
          {(control) => (
            <PasswordInput {...control} {...register("currentPassword")} autoComplete="current-password" />
          )}
        </Field>
      ) : null}
      <Field
        id="new-password"
        label="New password"
        hint="8 to 64 characters"
        error={errors.newPassword?.message}
      >
        {(control) => <PasswordInput {...control} {...register("newPassword")} autoComplete="new-password" />}
      </Field>
      <Field id="confirm-new-password" label="Confirm new password" error={errors.confirmPassword?.message}>
        {(control) => (
          <PasswordInput {...control} {...register("confirmPassword")} autoComplete="new-password" />
        )}
      </Field>
      {problem === undefined ? null : <Alert tone="problem" title={problem} />}
      <Button type="submit" variant={isTemporary ? "primary" : "outline"} disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : hasPassword ? "Change password" : "Set a password"}
      </Button>
    </form>
  );
}
