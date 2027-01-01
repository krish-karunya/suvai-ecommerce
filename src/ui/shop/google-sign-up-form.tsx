"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { googleCompleteSchema, meSchema } from "@/shared/schemas/customer";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { MobileInput } from "@/ui/components/mobile-input";
import { PasswordInput } from "@/ui/components/password-input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { CHANGE_PASSWORD_HREF } from "./shop-nav";

/** The password is asked for only when the number already has an account. */
const formSchema = googleCompleteSchema.omit({ password: true }).extend({ password: z.string().max(200) });
type FormValues = z.infer<typeof formSchema>;
type FormInput = z.input<typeof formSchema>;

const LINK = "font-bold text-brand-700 hover:underline";

interface GoogleSignUpFormProps {
  name: string;
  returnTo: string;
}

/** C11 Finish Google sign-up: name, mobile and, to link an existing account, its password (FR-047). */
export function GoogleSignUpForm({ name, returnTo }: Readonly<GoogleSignUpFormProps>) {
  const [problem, setProblem] = useState<string>();
  /** The number for which the password of its account is needed; null until the server asks. */
  const [linkMobile, setLinkMobile] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { register, control, handleSubmit, setError, formState } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name, mobile: "", password: "", acceptTerms: false },
  });
  const { errors, isSubmitting } = formState;
  const busy = isSubmitting || done;
  const mobile = useWatch({ control, name: "mobile" });
  const linking = linkMobile !== null && mobile === linkMobile;

  async function finish(values: FormValues) {
    setProblem(undefined);
    if (linking && values.password === "") {
      setError("password", { message: "Enter the password of this account" }, { shouldFocus: true });
      return;
    }
    try {
      const me = await callApi({
        area: "shop",
        path: "/api/auth/google/complete",
        method: "POST",
        body: { ...values, password: linking ? values.password : null },
        response: meSchema,
      });
      setDone(true);
      openFresh(me.signedIn && me.customer.mustChangePassword ? CHANGE_PASSWORD_HREF : returnTo);
    } catch (error) {
      showRefusal(error, values.mobile);
    }
  }

  function showRefusal(error: unknown, mobile: string) {
    if (!(error instanceof ApiError)) {
      setProblem(messageOf(error));
    } else if (error.code === "LINK_PASSWORD_REQUIRED") {
      setLinkMobile(mobile);
    } else if (error.code === "GOOGLE_LINK_CONFLICT") {
      setError("mobile", { message: error.message }, { shouldFocus: true });
    } else if (error.code === "INVALID_CREDENTIALS") {
      setError("password", { message: "This password is not right" }, { shouldFocus: true });
    } else if (error.code === "SESSION_ENDED") {
      openFresh("/login?error=google-expired");
    } else {
      const field = (["name", "mobile"] as const).find((key) => error.fields[key] !== undefined);
      if (field) {
        setError(field, { message: error.fields[field] ?? error.message }, { shouldFocus: true });
      } else {
        setProblem(error.message);
      }
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void handleSubmit(finish)(event);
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
      {linking ? (
        <>
          <Alert tone="notice" title="This number already has an account.">
            Enter its password once to link Google. Next time, Google signs you straight in.
          </Alert>
          <Field id="password" label="Password of this account" error={errors.password?.message}>
            {(field) => (
              <PasswordInput {...field} {...register("password")} autoComplete="current-password" autoFocus />
            )}
          </Field>
          <Link
            href="/forgot-password"
            className={`-my-2 flex min-h-11 items-center self-end text-label ${LINK}`}
          >
            Forgot it? Call the shop
          </Link>
        </>
      ) : null}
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
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Signing you in…" : linking ? "Link Google and continue" : "Continue"}
      </Button>
      <Button asChild variant="text" className="self-center">
        <Link href="/login">Cancel</Link>
      </Button>
    </form>
  );
}
