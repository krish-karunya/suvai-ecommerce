"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { retentionSectionSchema, type AdminSettings } from "@/shared/schemas/settings";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";

import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

/** An empty box means "not decided yet" (DEC-33). */
const formSchema = z.strictObject({
  retention: z.strictObject({
    retentionDays: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : Number(value)))
      .pipe(retentionSectionSchema.shape.retentionDays),
  }),
});
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

/** How long customer data is kept (FR-043). "Remove all demo data" joins this tab later (DEC-74). */
export function DataTab({ settings }: { settings: AdminSettings }) {
  const days = settings.retention.retentionDays;
  const { register, handleSubmit, setError, formState } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: { retention: { retentionDays: days === null ? "" : String(days) } },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const { save, problem } = useTabSave(setError);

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
            Agree the number of days with the CA. Removing the demo data will also be done from this tab.
          </p>
        </AsideCard>
      }
    >
      <SettingsCard
        title="Retention period"
        description="Once set, names, mobiles and addresses on orders older than this are removed every day. Amounts and items stay for the shop's records."
      >
        <Field
          id="retention-days"
          label="Keep personal details on orders for (days)"
          hint="30 to 3,650 days · leave empty until agreed with the CA"
          error={errors.retention?.retentionDays?.message}
          className="max-w-xs"
        >
          {(field) => <Input {...field} inputMode="numeric" {...register("retention.retentionDays")} />}
        </Field>
      </SettingsCard>
    </SettingsPanel>
  );
}
