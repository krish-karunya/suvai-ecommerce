"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { orderRulesFormSchema, type AdminSettings } from "@/shared/schemas/settings";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";

import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

const formSchema = z.strictObject({ orderRules: orderRulesFormSchema });
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

const PAISE_PER_RUPEE = 100;

/** Limits checked when an order is placed (FR-026, ranges of DEC-73). */
export function RulesTab({ settings }: { settings: AdminSettings }) {
  const rules = settings.orderRules;
  const { register, handleSubmit, setError, formState } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      orderRules: {
        minOrderPaise: rules.minOrderPaise / PAISE_PER_RUPEE,
        maxPacksPerVariant: rules.maxPacksPerVariant,
        firstOrderCapPaise: rules.firstOrderCapPaise / PAISE_PER_RUPEE,
        maxOrdersPerMobilePerDay: rules.maxOrdersPerMobilePerDay,
      },
    },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const { save, problem } = useTabSave(setError);
  const number = { valueAsNumber: true } as const;

  return (
    <SettingsPanel
      onSubmit={(event) => {
        void handleSubmit((output) => save(output))(event);
      }}
      saving={isSubmitting}
      dirty={isDirty}
      problem={problem}
      aside={
        <AsideCard title="When rules change">
          <p className="text-caption text-ink-600">
            New limits apply to orders placed from now on. Orders already placed are not changed.
          </p>
        </AsideCard>
      }
    >
      <SettingsCard title="Order rules" description="Checked in the cart and again when an order is placed.">
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field
            id="rules-min-order"
            label="Minimum order (₹)"
            hint="₹0 to ₹2,000 · 0 means no minimum"
            error={errors.orderRules?.minOrderPaise?.message}
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={0}
                {...register("orderRules.minOrderPaise", number)}
              />
            )}
          </Field>
          <Field
            id="rules-max-packs"
            label="Most packs of one size per order"
            hint="1 to 50"
            error={errors.orderRules?.maxPacksPerVariant?.message}
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={1}
                {...register("orderRules.maxPacksPerVariant", number)}
              />
            )}
          </Field>
          <Field
            id="rules-first-order"
            label="First-order limit (₹)"
            hint="A new customer's first order can't be larger · 0 means no limit"
            error={errors.orderRules?.firstOrderCapPaise?.message}
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={0}
                {...register("orderRules.firstOrderCapPaise", number)}
              />
            )}
          </Field>
          <Field
            id="rules-per-day"
            label="Orders per mobile per day"
            hint="0 to 20 · 0 means no limit"
            error={errors.orderRules?.maxOrdersPerMobilePerDay?.message}
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                inputMode="numeric"
                min={0}
                {...register("orderRules.maxOrdersPerMobilePerDay", number)}
              />
            )}
          </Field>
        </div>
      </SettingsCard>
    </SettingsPanel>
  );
}
