"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  changeAdminPasswordSchema,
  okResponseSchema,
  type ChangeAdminPassword,
} from "@/shared/schemas/admin";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { handleAdminSignInError } from "./admin-session";

const FIELDS = [
  { name: "currentPassword", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Repeat the new password", autoComplete: "new-password" },
] as const;

/** Changes the admin's own password (FR-021, FR-022 AC-2). */
export function PasswordForm({ isTemporary }: { isTemporary: boolean }) {
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const { register, handleSubmit, setError, formState } = useForm<ChangeAdminPassword>({
    resolver: zodResolver(changeAdminPasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = formState;
  const busy = isSubmitting || done;

  async function save(values: ChangeAdminPassword) {
    setProblem(undefined);
    try {
      await callApi({
        area: "admin",
        path: "/api/admin/auth/password",
        method: "POST",
        body: values,
        response: okResponseSchema,
      });
      setDone(true);
      openFresh("/admin");
    } catch (error) {
      if (handleAdminSignInError(error)) {
        return;
      }
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        setError("currentPassword", { message: "This is not your current password" }, { shouldFocus: true });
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
      className="flex flex-col gap-4"
    >
      {FIELDS.map((field) => (
        <Field
          key={field.name}
          id={field.name}
          label={"label" in field ? field.label : isTemporary ? "Temporary password" : "Current password"}
          hint={field.name === "newPassword" ? "At least 10 characters" : undefined}
          error={errors[field.name]?.message}
        >
          {(control) => (
            <PasswordInput {...control} {...register(field.name)} autoComplete={field.autoComplete} />
          )}
        </Field>
      ))}
      {problem === undefined ? null : <Alert tone="problem" title={problem} />}
      <Button type="submit" busy={busy} className="w-full">
        {busy ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
