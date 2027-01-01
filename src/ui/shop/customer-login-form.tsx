"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { loginSchema, meSchema, type Login, type LoginInput } from "@/shared/schemas/customer";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { MobileInput } from "@/ui/components/mobile-input";
import { PasswordInput } from "@/ui/components/password-input";
import { callApi, messageOf } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { GoogleButton, googleProblemOf, OrDivider } from "./google-button";
import { LogInSkeleton } from "./page-skeletons";
import { CHANGE_PASSWORD_HREF, signInHref } from "./shop-nav";
import { useReturnTo } from "./use-return-to";

/** Log in with mobile and password (C09, FR-048). */
export function CustomerLoginForm() {
  const { returnTo, checking } = useReturnTo();
  const googleProblem = googleProblemOf(useSearchParams().get("error"));
  const [problem, setProblem] = useState<string | undefined>(googleProblem);
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState } = useForm<LoginInput, unknown, Login>({
    resolver: zodResolver(loginSchema),
    defaultValues: { mobile: "", password: "" },
  });
  const { errors, isSubmitting } = formState;
  const busy = isSubmitting || done;

  async function logIn(values: Login) {
    setProblem(undefined);
    try {
      const me = await callApi({
        area: "shop",
        path: "/api/auth/login",
        method: "POST",
        body: values,
        response: meSchema,
      });
      setDone(true);
      openFresh(me.signedIn && me.customer.mustChangePassword ? CHANGE_PASSWORD_HREF : returnTo);
    } catch (error) {
      setProblem(messageOf(error));
    }
  }

  if (checking) {
    return <LogInSkeleton label="Checking your sign-in…" />;
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(logIn)(event);
        }}
        className="flex flex-col gap-3.5"
      >
        {problem === undefined ? null : <Alert tone="problem" title={problem} />}
        <Field id="mobile" label="Mobile number" error={errors.mobile?.message}>
          {(control) => <MobileInput {...control} {...register("mobile")} />}
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          {(control) => (
            <PasswordInput {...control} {...register("password")} autoComplete="current-password" />
          )}
        </Field>
        <Link
          href="/forgot-password"
          className="-my-2 flex min-h-11 items-center self-end text-label font-bold text-brand-700 hover:underline"
        >
          Forgot password?
        </Link>
        <Button type="submit" busy={busy} className="w-full">
          {busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <OrDivider />
      <GoogleButton returnTo={returnTo} />
      <p className="text-center">
        New to SUVAI?{" "}
        <Link
          href={signInHref("/signup", returnTo)}
          className="inline-flex min-h-11 items-center font-extrabold text-brand-700 hover:underline"
        >
          Create account
        </Link>
      </p>
      <p className="text-center text-caption text-ink-600">
        Your cart and meal plan are saved while you log in.
      </p>
    </>
  );
}
