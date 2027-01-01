"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { formatShortDate } from "@/shared/dates";
import { isDraftText } from "@/shared/policies";
import { MAX_POLICY_LENGTH, policiesSectionSchema, type AdminSettings } from "@/shared/schemas/settings";
import { Button } from "@/ui/components/button";
import { Chip } from "@/ui/components/chip";
import { Textarea } from "@/ui/components/input";
import { Markdown } from "@/ui/components/markdown";
import { cn } from "@/ui/lib/cn";

import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

const formSchema = z.strictObject({ policies: policiesSectionSchema });
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

type PageKey = keyof FormInput["policies"];

const PAGE_INFO: Record<PageKey, { label: string; slug: string; hint: string }> = {
  terms: { label: "Terms of use", slug: "terms", hint: "Customers accept these when they sign up." },
  privacy: {
    label: "Privacy policy",
    slug: "privacy",
    hint: "Customers accept this when they sign up. Say what is collected and why.",
  },
  cancellation: {
    label: "Cancellation & returns",
    slug: "cancellation",
    hint: "When an order can be cancelled, and what happens with items that are short or damaged.",
  },
  deliveryInfoIntro: {
    label: "Delivery page intro",
    slug: "delivery",
    hint: "A short note above the list of areas. The rest of the page is written from these settings.",
  },
};
const PAGES = Object.keys(PAGE_INFO) as PageKey[];

interface PoliciesTabProps {
  settings: AdminSettings;
  drafts: Record<"terms" | "privacy" | "cancellation", string>;
}

/** The policy pages customers read (FR-020), starting from the drafts of DEC-71. */
export function PoliciesTab({ settings, drafts }: PoliciesTabProps) {
  const { policies } = settings;
  const [page, setPage] = useState<PageKey>("terms");
  const [preview, setPreview] = useState(false);
  const { register, handleSubmit, setError, setValue, control, formState } = useForm<
    FormInput,
    unknown,
    FormOutput
  >({
    resolver: zodResolver(formSchema),
    defaultValues: {
      policies: {
        terms: policies.terms,
        privacy: policies.privacy,
        cancellation: policies.cancellation,
        deliveryInfoIntro: policies.deliveryInfoIntro,
      },
    },
  });
  const { errors, isSubmitting, isDirty, dirtyFields } = formState;
  const { save, problem } = useTabSave(setError);
  const texts = useWatch({ control, name: "policies" });
  const current = PAGE_INFO[page];
  const text = texts[page];
  const error = errors.policies?.[page]?.message;
  const acceptedAgain = dirtyFields.policies?.terms === true || dirtyFields.policies?.privacy === true;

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
            The starter texts are drafts. Have the CA check them, then remove the Draft line at the top.
          </p>
          {acceptedAgain ? (
            <p className="rounded-md bg-turmeric-100 px-3 py-2 text-caption text-turmeric-700">
              You changed the Terms or the Privacy policy. Signed-in customers will be asked to accept them
              again.
            </p>
          ) : null}
        </AsideCard>
      }
    >
      <SettingsCard
        title="Policies"
        description="Write in plain sentences. Use ## for a heading and - for a list item."
      >
        <div role="tablist" aria-label="Policy pages" className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
          {PAGES.map((key) => {
            const { label } = PAGE_INFO[key];
            const isDraft = key !== "deliveryInfoIntro" && isDraftText(texts[key]);
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={page === key}
                onClick={() => {
                  setPage(key);
                }}
                className={cn(
                  "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-label whitespace-nowrap",
                  page === key
                    ? "bg-brand-700 text-white"
                    : "bg-surface inset-ring inset-ring-line-200 hover:bg-brand-100",
                )}
              >
                {label}
                {isDraft ? <span className="text-caption font-normal opacity-80">· Draft</span> : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-caption text-ink-600">{current.hint}</p>
          {page === "deliveryInfoIntro" ? null : <LastChange at={policies.updatedAt[page]} />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-neutral-100 p-1">
            {[false, true].map((showPreview) => (
              <button
                key={String(showPreview)}
                type="button"
                aria-pressed={preview === showPreview}
                onClick={() => {
                  setPreview(showPreview);
                }}
                className={cn(
                  "min-h-9 rounded-full px-3.5 text-caption font-bold",
                  preview === showPreview ? "bg-surface shadow-sm" : "text-ink-600",
                )}
              >
                {showPreview ? "Preview" : "Edit"}
              </button>
            ))}
          </div>
          <span className="ml-auto flex flex-wrap items-center gap-1">
            {page === "deliveryInfoIntro" ? null : (
              <Button
                type="button"
                variant="text"
                size="sm"
                onClick={() => {
                  setValue(`policies.${page}`, drafts[page], { shouldDirty: true });
                }}
              >
                Use the starter text
              </Button>
            )}
            <Button asChild variant="text" size="sm">
              <a href={`/info/${current.slug}`} target="_blank" rel="noopener noreferrer">
                Saved page
                <ExternalLink aria-hidden />
              </a>
            </Button>
          </span>
        </div>

        {preview ? (
          <div className="min-h-64 rounded-md p-4 inset-ring inset-ring-line-200">
            {text.trim() === "" ? (
              <p className="text-ink-600">Nothing written yet.</p>
            ) : (
              <Markdown>{text}</Markdown>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="policy-text" className="sr-only">
              {current.label}
            </label>
            <Textarea
              // Each page has its own box, so undo and the cursor stay with it.
              key={page}
              id="policy-text"
              rows={page === "deliveryInfoIntro" ? 5 : 18}
              maxLength={page === "deliveryInfoIntro" ? 2_000 : MAX_POLICY_LENGTH}
              aria-invalid={error ? true : undefined}
              aria-describedby="policy-text-message"
              className="font-mono text-caption leading-6"
              {...register(`policies.${page}`)}
            />
            <p
              id="policy-text-message"
              className={cn("text-caption", error ? "text-tomato-600" : "text-ink-600")}
              {...(error ? { role: "alert" } : {})}
            >
              {error ??
                `${text.length.toLocaleString("en-IN")} of ${(page === "deliveryInfoIntro" ? 2_000 : MAX_POLICY_LENGTH).toLocaleString("en-IN")} characters`}
            </p>
          </div>
        )}
      </SettingsCard>
    </SettingsPanel>
  );
}

function LastChange({ at }: { at: string | null }) {
  return at === null ? (
    <Chip tone="turmeric">Starter text, not saved yet</Chip>
  ) : (
    <span className="text-caption text-ink-600">Last changed {formatShortDate(new Date(at))}</span>
  );
}
