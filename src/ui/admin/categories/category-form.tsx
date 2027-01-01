"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  adminCategorySchema,
  categoryFormSchema,
  type AdminCategory,
  type CategoryFormInput,
  type CategoryFormValues,
  type CategoryType,
} from "@/shared/schemas/category";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";

import { handleAdminSignInError } from "../admin-session";

const SERVER_FIELDS = ["name", "displayOrder"] as const;

interface CategoryFormProps {
  type: CategoryType;
  /** The category to edit; absent to add one. */
  category?: AdminCategory | undefined;
  /** Where a new category goes: after the others. */
  nextOrder: number;
  onSaved: (category: AdminCategory, isNew: boolean) => void;
  onCancel?: (() => void) | undefined;
}

/** Add or edit a category (A09 side panel, FR-027). */
export function CategoryForm({ type, category, nextOrder, onSaved, onCancel }: CategoryFormProps) {
  const [problem, setProblem] = useState<string>();
  const { register, control, handleSubmit, setError, reset, formState } = useForm<
    CategoryFormInput,
    unknown,
    CategoryFormValues
  >({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? "",
      displayOrder: category?.displayOrder ?? nextOrder,
      active: category?.active ?? true,
    },
  });
  const { errors, isSubmitting } = formState;
  const idPrefix = category ? `category-${category.id}` : "category-new";

  async function save(values: CategoryFormValues) {
    setProblem(undefined);
    try {
      const saved = await callApi({
        area: "admin",
        path: category ? `/api/admin/categories/${category.id}` : "/api/admin/categories",
        method: category ? "PATCH" : "POST",
        body: category ? { ...values, version: category.version } : { ...values, type },
        response: adminCategorySchema,
      });
      if (!category) {
        reset({ name: "", displayOrder: nextOrder + 1, active: true });
      }
      onSaved(saved, !category);
    } catch (error) {
      if (handleAdminSignInError(error)) {
        return;
      }
      const field =
        error instanceof ApiError
          ? SERVER_FIELDS.find((name) => error.fields[name] !== undefined)
          : undefined;
      if (error instanceof ApiError && field) {
        setError(field, { message: error.fields[field] ?? error.message }, { shouldFocus: true });
      } else {
        setProblem(
          error instanceof ApiError && error.code === "CONFLICT"
            ? "Someone else changed this category. Close the form to see their change, then try again"
            : messageOf(error),
        );
      }
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        // The phone form sits in a dialog; React passes its events up through the page.
        event.stopPropagation();
        void handleSubmit(save)(event);
      }}
      className="flex flex-col gap-3.5"
    >
      <Field id={`${idPrefix}-name`} label="Name" error={errors.name?.message}>
        {(field) => (
          <Input
            {...field}
            {...register("name")}
            placeholder={type === "PRODUCT" ? "e.g. Fruits" : "e.g. Chettinad"}
            autoComplete="off"
          />
        )}
      </Field>
      <div className="flex items-center gap-3 rounded-md bg-cream-050 px-3.5 py-3 text-caption text-ink-600 inset-ring inset-ring-line-200">
        <ImageIcon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>
          Images are added with product photos. Until then the shop shows a coloured tile with the name.
        </span>
      </div>
      <Field
        id={`${idPrefix}-order`}
        label="Display order"
        hint="Lower numbers show first. You can also drag in the list"
        error={errors.displayOrder?.message}
      >
        {(field) => (
          <Input
            {...field}
            type="number"
            inputMode="numeric"
            min={0}
            className="max-w-32"
            {...register("displayOrder", { valueAsNumber: true })}
          />
        )}
      </Field>
      <div className="flex items-center gap-2.5 text-label font-normal">
        <Controller
          control={control}
          name="active"
          render={({ field: { value, onChange, ref } }) => (
            <Checkbox ref={ref} id={`${idPrefix}-active`} checked={value} onCheckedChange={onChange} />
          )}
        />
        <label htmlFor={`${idPrefix}-active`}>Active — show to customers</label>
      </div>
      {problem === undefined ? null : <Alert tone="problem" title={problem} />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel ? (
          <Button type="button" variant="text" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" busy={isSubmitting} className="max-lg:flex-1">
          {category ? "Save category" : "Add category"}
        </Button>
      </div>
    </form>
  );
}
