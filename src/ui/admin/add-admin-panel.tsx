"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { adminAccountSchema, createAdminSchema, type CreateAdmin } from "@/shared/schemas/admin";
import { createTemporaryPassword } from "@/shared/temporary-password";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";

import { handleAdminSignInError } from "./admin-session";
import { CopyPassword } from "./copy-password";

interface AddAdminPanelProps {
  placesLeft: number;
  onClose: () => void;
  onCreated: () => void;
}

export function AddAdminPanel({ placesLeft, onClose, onCreated }: AddAdminPanelProps) {
  const [problem, setProblem] = useState<string>();
  const [created, setCreated] = useState<CreateAdmin>();
  const { register, handleSubmit, setError, setFocus, formState } = useForm<CreateAdmin>({
    resolver: zodResolver(createAdminSchema),
    // Opened only by a tap, so the random password is never made on the server.
    defaultValues: () =>
      Promise.resolve({ name: "", loginId: "", temporaryPassword: createTemporaryPassword() }),
  });
  const { errors, isSubmitting } = formState;

  async function create(values: CreateAdmin) {
    setProblem(undefined);
    try {
      await callApi({
        area: "admin",
        path: "/api/admin/admins",
        method: "POST",
        body: values,
        response: adminAccountSchema,
      });
      setCreated(values);
      onCreated();
    } catch (error) {
      if (handleAdminSignInError(error)) {
        return;
      }
      if (error instanceof ApiError && error.fields.loginId !== undefined) {
        setError("loginId", { message: error.fields.loginId });
        setFocus("loginId");
      } else {
        setProblem(messageOf(error));
      }
    }
  }

  return (
    <section
      aria-labelledby="add-admin"
      className="flex flex-col gap-3.5 rounded-xl bg-surface p-5 shadow-sm xl:w-100 xl:shrink-0"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="add-admin" className="font-display text-h2">
          {created ? `${created.name} can sign in now` : "Add admin"}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-cream-050"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {created ? (
        <>
          <p className="text-ink-600">
            Give them the login ID <b className="text-ink-900">{created.loginId}</b> and this temporary
            password. It is shown only once, and they change it at the first sign-in.
          </p>
          <CopyPassword password={created.temporaryPassword} />
          <Button onClick={onClose}>Done</Button>
        </>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            void handleSubmit(create)(event);
          }}
          className="flex flex-col gap-3.5"
        >
          <Field id="admin-name" label="Name" error={errors.name?.message}>
            {(control) => (
              <Input {...control} {...register("name")} placeholder="e.g. Brother" autoComplete="off" />
            )}
          </Field>
          <Field id="admin-login-id" label="Login ID" error={errors.loginId?.message}>
            {(control) => (
              <Input
                {...control}
                {...register("loginId")}
                placeholder="letters and numbers"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            )}
          </Field>
          <Field
            id="admin-password"
            label="Temporary password"
            hint="They must change it at first sign-in"
            error={errors.temporaryPassword?.message}
          >
            {(control) => (
              <Input {...control} {...register("temporaryPassword")} autoComplete="off" spellCheck={false} />
            )}
          </Field>
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating…" : "Create admin"}
          </Button>
          <p className="text-caption font-normal text-ink-600">
            {placesLeft} {placesLeft === 1 ? "place" : "places"} left.
          </p>
        </form>
      )}
    </section>
  );
}
