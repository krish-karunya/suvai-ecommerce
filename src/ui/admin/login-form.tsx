"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { safeReturnTo } from "@/shared/return-to";
import { adminLoginSchema, adminResponseSchema, type AdminLogin } from "@/shared/schemas/admin";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { Spinner } from "@/ui/components/loading";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf, refreshSignIn } from "@/ui/lib/api";

import { ADMIN_PASSWORD, openFresh } from "./admin-session";

/** The shared messages are written for customers; these are for the shop (A01). */
function loginMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
    return "Login ID or password is not right";
  }
  if (error instanceof ApiError && error.code === "ACCOUNT_DISABLED") {
    return "This account is switched off. Ask another admin";
  }
  return messageOf(error);
}

/** Admin sign-in (A01, FR-021). */
export function LoginForm() {
  const wanted = useSearchParams().get("returnTo");
  const returnTo = safeReturnTo(wanted, "/admin");
  // Coming from a private page usually means that only the 15-minute token is over.
  const [resuming, setResuming] = useState(wanted !== null);
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, formState } = useForm<AdminLogin>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { loginId: "", password: "" },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  useEffect(() => {
    if (wanted === null) {
      return;
    }
    refreshSignIn("admin").then(
      (refreshed) => {
        if (refreshed) {
          openFresh(returnTo);
        } else {
          setResuming(false);
        }
      },
      () => {
        setResuming(false);
      },
    );
  }, [wanted, returnTo]);

  async function signIn(values: AdminLogin) {
    setProblem(undefined);
    try {
      const { admin } = await callApi({
        area: "admin",
        path: "/api/admin/auth/login",
        method: "POST",
        body: values,
        response: adminResponseSchema,
      });
      openFresh(admin.mustChangePassword ? ADMIN_PASSWORD : returnTo);
    } catch (error) {
      setProblem(loginMessage(error));
      // Keeps the button usable: the form counts as "submitted" only after a sign-in.
      throw error;
    }
  }

  if (resuming) {
    return (
      <div role="status" className="flex items-center gap-3 py-6 text-ink-600">
        <Spinner />
        Checking your sign-in…
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        handleSubmit(signIn)(event).catch(() => undefined);
      }}
      className="flex flex-col gap-4"
    >
      <Field id="login-id" label="Login ID" error={errors.loginId?.message}>
        {(control) => (
          <Input
            {...control}
            {...register("loginId")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        )}
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        {(control) => (
          <PasswordInput {...control} {...register("password")} autoComplete="current-password" />
        )}
      </Field>
      {problem === undefined ? null : <Alert tone="problem" title={problem} />}
      <Button type="submit" disabled={isSubmitting || isSubmitSuccessful} className="w-full">
        {isSubmitting || isSubmitSuccessful ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
