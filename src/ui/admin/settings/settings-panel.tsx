"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/cn";

import { useSettings, type SaveOutcome } from "./settings-context";

import type { ComponentProps, ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

interface SettingsPanelProps {
  /** Submits the tab's form; `handleSubmit(save)` from react-hook-form. */
  onSubmit: NonNullable<ComponentProps<"form">["onSubmit"]>;
  saving: boolean;
  dirty: boolean;
  problem?: string | undefined;
  /** Shown above Save: what customers will see, or a checklist. */
  aside?: ReactNode;
  children: ReactNode;
}

/** A tab: labelled fields in cards, and beside them the preview and Save changes (A16). */
export function SettingsPanel({ onSubmit, saving, dirty, problem, aside, children }: SettingsPanelProps) {
  const { setDirty } = useSettings();
  useEffect(() => {
    setDirty(dirty);
  }, [dirty, setDirty]);

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-5"
    >
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      <aside className="flex flex-col gap-3 xl:sticky xl:top-6">
        {aside}
        {problem === undefined ? null : <Alert tone="problem" title={problem} />}
        <Button type="submit" busy={saving} disabled={!dirty}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <p className="text-center text-caption text-ink-600">
          {dirty ? "Every change is logged with your name and time." : "No unsaved changes."}
        </p>
      </aside>
    </form>
  );
}

/** A white card with a heading. */
export function SettingsCard({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-3.5 rounded-lg bg-surface p-4 shadow-sm lg:p-5", className)}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="flex-1">
          <h2 className="font-display text-h2">{title}</h2>
          {description === undefined ? null : <p className="text-caption text-ink-600">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A small card beside the form. */
export function AsideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface p-4 shadow-sm">
      <b className="text-caption">{title}</b>
      {children}
    </div>
  );
}

/**
 * Saves the tab and puts any refusal where it belongs: on its field when the server names
 * one (field names are the form's own, "hours.weeklyHours.0.close"), else beside Save.
 */
export function useTabSave<Values extends FieldValues>(setError: UseFormSetError<Values>) {
  const { saveSections } = useSettings();
  const [problem, setProblem] = useState<string>();

  async function save(sections: Parameters<typeof saveSections>[0]): Promise<SaveOutcome> {
    setProblem(undefined);
    const outcome = await saveSections(sections);
    if (!outcome.saved) {
      const entries = Object.entries(outcome.fields);
      entries.forEach(([field, message], index) => {
        setError(field as Path<Values>, { message }, { shouldFocus: index === 0 });
      });
      if (entries.length === 0) {
        setProblem(outcome.problem);
      } else {
        setProblem("Check the highlighted fields");
      }
    }
    return outcome;
  }

  return { save, problem };
}
