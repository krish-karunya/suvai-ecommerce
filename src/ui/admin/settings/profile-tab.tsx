"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, CircleDashed } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { formatMobile } from "@/shared/contact";
import { complianceSectionSchema, profileSectionSchema, type AdminSettings } from "@/shared/schemas/settings";
import { Field } from "@/ui/components/field";
import { Input, Textarea } from "@/ui/components/input";
import { cn } from "@/ui/lib/cn";

import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

const formSchema = z.strictObject({ profile: profileSectionSchema, compliance: complianceSectionSchema });
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

function phoneText(phone: string | null): string {
  return phone === null ? "" : formatMobile(phone);
}

/** Shop profile and licence details (FR-023): saved half-filled if need be (DEC-70). */
export function ProfileTab({ settings }: { settings: AdminSettings }) {
  const { profile, compliance } = settings;
  const officer = compliance.grievanceOfficer;
  const { register, handleSubmit, setError, control, formState } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      profile: {
        displayName: profile.displayName,
        legalName: profile.legalName ?? "",
        address: profile.address ?? "",
        phone: phoneText(profile.phone),
        whatsapp: phoneText(profile.whatsapp),
        email: profile.email ?? "",
      },
      compliance: {
        fssaiNumber: compliance.fssaiNumber ?? "",
        gstin: compliance.gstin ?? "",
        grievanceOfficer: {
          name: officer.name ?? "",
          designation: officer.designation ?? "",
          phone: phoneText(officer.phone),
          email: officer.email ?? "",
        },
      },
    },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const { save, problem } = useTabSave(setError);
  const values = useWatch({ control });

  const filled = (value: string | null | undefined) => (value ?? "").trim() !== "";
  const checklist = [
    { label: "Legal name", done: filled(values.profile?.legalName) },
    { label: "Shop address", done: filled(values.profile?.address) },
    { label: "Shop phone", done: filled(values.profile?.phone) },
    { label: "WhatsApp number", done: filled(values.profile?.whatsapp) },
    {
      label: "Grievance officer (name, phone and email)",
      done:
        filled(values.compliance?.grievanceOfficer?.name) &&
        filled(values.compliance?.grievanceOfficer?.phone) &&
        filled(values.compliance?.grievanceOfficer?.email),
    },
    { label: "FSSAI licence number", done: filled(values.compliance?.fssaiNumber) },
  ];
  const left = checklist.filter(({ done }) => !done).length;

  return (
    <SettingsPanel
      onSubmit={(event) => {
        void handleSubmit((output) => save(output))(event);
      }}
      saving={isSubmitting}
      dirty={isDirty}
      problem={problem}
      aside={
        <AsideCard title="Before launch">
          <p className="text-caption text-ink-600">
            {left === 0
              ? "Everything the shop must show customers is filled in."
              : `${String(left)} of ${String(checklist.length)} still to fill in. You can save what you have now.`}
          </p>
          <ul className="flex flex-col gap-1.5">
            {checklist.map(({ label, done }) => (
              <li
                key={label}
                className={cn(
                  "flex items-start gap-2 text-caption",
                  done ? "text-brand-700" : "text-ink-900",
                )}
              >
                {done ? (
                  <CircleCheck className="mt-px size-4 shrink-0" aria-hidden />
                ) : (
                  <CircleDashed className="mt-px size-4 shrink-0 text-ink-500" aria-hidden />
                )}
                <span>
                  {label}
                  <span className="sr-only">{done ? ": done" : ": missing"}</span>
                </span>
              </li>
            ))}
          </ul>
        </AsideCard>
      }
    >
      <SettingsCard title="Shop details" description="Shown in the footer, on the About page and on bills.">
        <Field id="profile-display-name" label="Shop name" error={errors.profile?.displayName?.message}>
          {(field) => <Input {...field} {...register("profile.displayName")} />}
        </Field>
        <Field
          id="profile-legal-name"
          label="Legal name"
          hint="As on the FSSAI licence"
          error={errors.profile?.legalName?.message}
        >
          {(field) => <Input {...field} {...register("profile.legalName")} />}
        </Field>
        <Field id="profile-address" label="Shop address" error={errors.profile?.address?.message}>
          {(field) => <Textarea {...field} {...register("profile.address")} rows={3} />}
        </Field>
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field
            id="profile-phone"
            label="Shop phone"
            hint="Mobile, or landline with STD code"
            error={errors.profile?.phone?.message}
          >
            {(field) => <Input {...field} {...register("profile.phone")} type="tel" inputMode="tel" />}
          </Field>
          <Field
            id="profile-whatsapp"
            label="WhatsApp number"
            hint="A mobile number"
            error={errors.profile?.whatsapp?.message}
          >
            {(field) => <Input {...field} {...register("profile.whatsapp")} type="tel" inputMode="tel" />}
          </Field>
        </div>
        <Field id="profile-email" label="Shop email (optional)" error={errors.profile?.email?.message}>
          {(field) => <Input {...field} {...register("profile.email")} type="email" autoComplete="off" />}
        </Field>
      </SettingsCard>

      <SettingsCard
        title="Licence details"
        description="Required on the site by the FSSAI and the e-commerce rules."
      >
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field
            id="compliance-fssai"
            label="FSSAI licence number"
            hint="14 digits"
            error={errors.compliance?.fssaiNumber?.message}
          >
            {(field) => <Input {...field} {...register("compliance.fssaiNumber")} inputMode="numeric" />}
          </Field>
          <Field
            id="compliance-gstin"
            label="GSTIN (optional)"
            hint="Leave empty while the shop is not GST-registered"
            error={errors.compliance?.gstin?.message}
          >
            {(field) => <Input {...field} {...register("compliance.gstin")} className="uppercase" />}
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Grievance officer"
        description="The person customers can complain to. Shown in the footer and on the policy pages."
      >
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field id="officer-name" label="Name" error={errors.compliance?.grievanceOfficer?.name?.message}>
            {(field) => <Input {...field} {...register("compliance.grievanceOfficer.name")} />}
          </Field>
          <Field
            id="officer-designation"
            label="Designation (optional)"
            hint="Shown as Owner when empty"
            error={errors.compliance?.grievanceOfficer?.designation?.message}
          >
            {(field) => <Input {...field} {...register("compliance.grievanceOfficer.designation")} />}
          </Field>
          <Field id="officer-phone" label="Phone" error={errors.compliance?.grievanceOfficer?.phone?.message}>
            {(field) => (
              <Input
                {...field}
                {...register("compliance.grievanceOfficer.phone")}
                type="tel"
                inputMode="tel"
              />
            )}
          </Field>
          <Field id="officer-email" label="Email" error={errors.compliance?.grievanceOfficer?.email?.message}>
            {(field) => (
              <Input
                {...field}
                {...register("compliance.grievanceOfficer.email")}
                type="email"
                autoComplete="off"
              />
            )}
          </Field>
        </div>
      </SettingsCard>
    </SettingsPanel>
  );
}
