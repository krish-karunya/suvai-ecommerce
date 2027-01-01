"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { formatMobile } from "@/shared/contact";
import {
  accountSchema,
  profileUpdateSchema,
  type Account,
  type ProfileUpdate,
} from "@/shared/schemas/account";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { callApi, messageOf } from "@/ui/lib/api";

import { handleShopSignInError } from "../shop-session";

interface ProfilePanelProps {
  account: Account;
  /** The Google email, partly hidden; null when Google isn't linked. */
  googleEmail: string | null;
  onChanged: (message: string) => void;
}

/** Name, mobile (changed only by the shop) and sign-in methods (C18 Profile, FR-049, P-53). */
export function ProfilePanel({ account, googleEmail, onChanged }: ProfilePanelProps) {
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, formState } = useForm<ProfileUpdate>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: { name: account.name },
  });
  const { errors, isSubmitting, isDirty } = formState;

  async function save(values: ProfileUpdate) {
    setProblem(undefined);
    try {
      await callApi({
        area: "shop",
        path: "/api/account",
        method: "PATCH",
        body: values,
        response: accountSchema,
      });
      onChanged("Profile saved");
    } catch (error) {
      if (!handleShopSignInError(error, "/account")) {
        setProblem(messageOf(error));
      }
    }
  }

  return (
    <section
      aria-labelledby="profile-title"
      className="flex flex-col gap-4 rounded-lg bg-surface p-4 shadow-sm lg:p-6"
    >
      <h2 id="profile-title" className="sr-only">
        Profile
      </h2>
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(save)(event);
        }}
        className="flex flex-col gap-3.5"
      >
        <Field id="profile-name" label="Name" error={errors.name?.message}>
          {(control) => <Input {...control} {...register("name")} autoComplete="name" />}
        </Field>
        <Field id="profile-mobile" label="Mobile number" hint="To change your mobile, call the shop">
          {(control) => <Input {...control} value={formatMobile(account.mobile)} readOnly disabled />}
        </Field>
        {problem === undefined ? null : <Alert tone="problem" title={problem} />}
        <Button type="submit" className="self-start" busy={isSubmitting} disabled={!isDirty}>
          {isSubmitting ? "Saving…" : "Save"}
        </Button>
      </form>
      <div className="flex flex-col gap-2 border-t border-line-200 pt-4">
        <h3 className="text-label">Sign-in methods</h3>
        <ul className="flex flex-col gap-1.5">
          <li>{account.hasPassword ? "Mobile + password" : "Mobile + password: not set yet (Security)"}</li>
          {googleEmail === null ? null : (
            <li>
              Google <span className="text-ink-600">· {googleEmail}</span>
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
