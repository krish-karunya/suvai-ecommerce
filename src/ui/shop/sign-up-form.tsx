"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { meSchema, signUpSchema, type SignUp, type SignUpInput } from "@/shared/schemas/customer";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { MobileInput } from "@/ui/components/mobile-input";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { GoogleButton, OrDivider } from "./google-button";
import { SignUpSkeleton } from "./page-skeletons";
import { signInHref } from "./shop-nav";
import { useReturnTo } from "./use-return-to";

/** Fields whose problems the server can find: a taken number, a common password. */
const SERVER_FIELDS = ["name", "mobile", "password"] as const;

const LINK = "font-bold text-brand-700 hover:underline";

/** Create an account with mobile and password (C10, FR-046). */
export function SignUpForm() {
  const { returnTo, checking } = useReturnTo();
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const { register, control, handleSubmit, setError, formState } = useForm<SignUpInput, unknown, SignUp>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", mobile: "", password: "", confirmPassword: "", acceptTerms: false },
  });
  const { errors, isSubmitting } = formState;
  const busy = isSubmitting || done;

  async function signUp(values: SignUp) {
    setProblem(undefined);
    try {
      await callApi({
        area: "shop",
        path: "/api/auth/signup",
        method: "POST",
        body: values,
        response: meSchema,
      });
      setDone(true);
      openFresh(returnTo);
    } catch (error) {
      const field =
        error instanceof ApiError
          ? SERVER_FIELDS.find((name) => error.fields[name] !== undefined)
          : undefined;
      if (error instanceof ApiError && field) {
        setError(field, { message: error.fields[field] ?? error.message }, { shouldFocus: true });
      } else {
        setProblem(messageOf(error));
      }
    }
  }

  if (checking) {
    return <SignUpSkeleton label="Checking your sign-in…" />;
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(signUp)(event);
        }}
        className="flex flex-col gap-3.5"
      >
        <Field id="name" label="Your name" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoComplete="name" />}
        </Field>
        <Field
          id="mobile"
          label="Mobile number"
          hint="The shop calls this number about deliveries"
          error={errors.mobile?.message}
        >
          {(field) => <MobileInput {...field} {...register("mobile")} />}
        </Field>
        <Field id="password" label="Password" hint="8 to 64 characters" error={errors.password?.message}>
          {(field) => <PasswordInput {...field} {...register("password")} autoComplete="new-password" />}
        </Field>
        <Field id="confirm-password" label="Confirm password" error={errors.confirmPassword?.message}>
          {(field) => (
            <PasswordInput {...field} {...register("confirmPassword")} autoComplete="new-password" />
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start gap-2.5 text-label font-normal">
            <Controller
              control={control}
              name="acceptTerms"
              render={({ field: { value, onChange, ref } }) => (
                <Checkbox
                  ref={ref}
                  id="accept-terms"
                  checked={value}
                  onCheckedChange={onChange}
                  {...(errors.acceptTerms && {
                    "aria-invalid": true,
                    "aria-describedby": "accept-terms-message",
                  })}
                />
              )}
            />
            <p className="pt-0.5">
              <label htmlFor="accept-terms">I agree to the</label>{" "}
              <Link href="/info/terms" target="_blank" className={LINK}>
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/info/privacy" target="_blank" className={LINK}>
                Privacy Policy
              </Link>
            </p>
          </div>
          {errors.acceptTerms ? (
            <p id="accept-terms-message" role="alert" className="text-caption text-tomato-600">
              {errors.acceptTerms.message}
            </p>
          ) : null}
        </div>
        {problem === undefined ? null : <Alert tone="problem" title={problem} />}
        <Button type="submit" busy={busy} className="w-full">
          {busy ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      <OrDivider />
      <GoogleButton returnTo={returnTo} />
      <p className="text-center">
        Already have an account?{" "}
        <Link
          href={signInHref("/login", returnTo)}
          className="inline-flex min-h-11 items-center font-extrabold text-brand-700 hover:underline"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
