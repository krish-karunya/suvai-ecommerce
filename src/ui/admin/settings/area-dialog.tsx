"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  deliveryAreaFormSchema,
  deliveryAreaSchema,
  type DeliveryAreaFormValues,
  type DeliveryAreaRecord,
} from "@/shared/schemas/settings";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/ui/components/dialog";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";

import { handleAdminSignInError } from "../admin-session";

import type { z } from "zod";

type AreaOutput = z.output<typeof deliveryAreaFormSchema>;

const SERVER_FIELDS = ["name", "pincode", "chargePaise"] as const;
const PAISE_PER_RUPEE = 100;

interface AreaDialogProps {
  /** The area to edit; absent to add one. */
  area?: DeliveryAreaRecord | undefined;
  /** The charge is asked for only in Per-area mode. */
  perArea: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}

/** Add or edit a delivery area (FR-025). Changes apply to new checkouts only (BR-014). */
export function AreaDialog({ area, perArea, open, onOpenChange, onSaved }: AreaDialogProps) {
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm<
    DeliveryAreaFormValues,
    unknown,
    AreaOutput
  >({
    resolver: zodResolver(deliveryAreaFormSchema),
    defaultValues: {
      name: area?.name ?? "",
      pincode: area?.pincode ?? "",
      chargePaise: (area?.chargePaise ?? 0) / PAISE_PER_RUPEE,
      active: area?.active ?? true,
    },
  });
  const { errors, isSubmitting } = formState;

  async function save(values: AreaOutput) {
    setProblem(undefined);
    try {
      await callApi({
        area: "admin",
        path: area ? `/api/admin/delivery-areas/${area.id}` : "/api/admin/delivery-areas",
        method: area ? "PATCH" : "POST",
        body: area ? { ...values, version: area.version } : values,
        response: deliveryAreaSchema,
      });
      onSaved(area ? "Area saved" : "Area added");
    } catch (error) {
      if (handleAdminSignInError(error)) {
        return;
      }
      if (error instanceof ApiError && error.code === "DUPLICATE") {
        setError("name", { message: error.message }, { shouldFocus: true });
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
            ? "Someone else changed this area. Close this box to see their change, then try again"
            : messageOf(error),
        );
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{area ? "Edit area" : "Add area"}</DialogTitle>
        <DialogDescription>
          Orders already placed keep the area and charge they were placed with.
        </DialogDescription>
        <form
          noValidate
          onSubmit={(event) => {
            // The dialog sits outside the tab's form, but React passes events up through it.
            event.stopPropagation();
            void handleSubmit(save)(event);
          }}
          className="flex flex-col gap-3.5"
        >
          <Field id="area-name" label="Area name" hint="As customers call it" error={errors.name?.message}>
            {(field) => <Input {...field} {...register("name")} autoComplete="off" />}
          </Field>
          <Field id="area-pincode" label="Pincode (optional)" error={errors.pincode?.message}>
            {(field) => <Input {...field} {...register("pincode")} inputMode="numeric" maxLength={6} />}
          </Field>
          {perArea ? (
            <Field
              id="area-charge"
              label="Delivery charge (₹)"
              hint="₹0 to ₹500"
              error={errors.chargePaise?.message}
            >
              {(field) => (
                <Input
                  {...field}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  {...register("chargePaise", { valueAsNumber: true })}
                />
              )}
            </Field>
          ) : null}
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : area ? "Save area" : "Add area"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
