"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { ADDRESS_LABELS } from "@/shared/enums";
import {
  ADDRESS_LABEL_NAMES,
  addressInputSchema,
  addressListSchema,
  type AddressFormInput,
  type AddressInput,
  type AreaOption,
  type SavedAddress,
} from "@/shared/schemas/account";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/components/select";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { cn } from "@/ui/lib/cn";

import { handleShopSignInError } from "../shop-session";

const SERVER_FIELDS = ["deliveryAreaId", "line", "landmark", "note"] as const;

interface AddressDialogProps {
  /** The address to edit; absent to add one. */
  address?: SavedAddress | undefined;
  areas: AreaOption[];
  /** The first address is always the default. */
  isFirst: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

/** Add or edit a saved address, with the field rules of checkout (FR-049, FR-012). */
export function AddressDialog({ address, areas, isFirst, open, onOpenChange, onSaved }: AddressDialogProps) {
  const [problem, setProblem] = useState<string>();
  const { register, control, handleSubmit, setError, formState } = useForm<
    AddressFormInput,
    unknown,
    AddressInput
  >({
    resolver: zodResolver(addressInputSchema),
    defaultValues: {
      label: address?.label ?? "HOME",
      // An area that no longer gets deliveries has to be chosen again.
      deliveryAreaId: address?.deliveryArea.active ? address.deliveryArea.id : "",
      line: address?.line ?? "",
      landmark: address?.landmark ?? "",
      note: address?.note ?? "",
      isDefault: address?.isDefault ?? isFirst,
    },
  });
  const { errors, isSubmitting } = formState;

  async function save(values: AddressInput) {
    setProblem(undefined);
    try {
      await callApi({
        area: "shop",
        path: address ? `/api/account/addresses/${address.id}` : "/api/account/addresses",
        method: address ? "PATCH" : "POST",
        body: values,
        response: addressListSchema,
      });
      onSaved();
    } catch (error) {
      if (handleShopSignInError(error, "/account")) {
        return;
      }
      const field =
        error instanceof ApiError
          ? SERVER_FIELDS.find((name) => error.fields[name] !== undefined)
          : undefined;
      if (error instanceof ApiError && field) {
        setError(field, { message: error.fields[field] ?? error.message }, { shouldFocus: true });
      } else {
        setProblem(messageOf(error));
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{address ? "Edit address" : "Add address"}</DialogTitle>
        <DialogDescription>Placed orders keep the address they were sent to.</DialogDescription>
        <form
          noValidate
          onSubmit={(event) => {
            void handleSubmit(save)(event);
          }}
          className="flex flex-col gap-3.5"
        >
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-label">Save as</legend>
            <Controller
              control={control}
              name="label"
              render={({ field: { value, onChange } }) => (
                <div className="flex gap-2">
                  {ADDRESS_LABELS.map((label) => (
                    <label
                      key={label}
                      className={cn(
                        "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full text-label inset-ring-[1.5px] has-focus-visible:outline-2",
                        value === label
                          ? "bg-brand-700 text-white inset-ring-brand-700"
                          : "bg-surface inset-ring-line-300",
                      )}
                    >
                      <input
                        type="radio"
                        name="label"
                        value={label}
                        checked={value === label}
                        onChange={() => {
                          onChange(label);
                        }}
                        className="sr-only"
                      />
                      {ADDRESS_LABEL_NAMES[label]}
                    </label>
                  ))}
                </div>
              )}
            />
          </fieldset>
          <Field
            id="address-area"
            label="Delivery area"
            hint={`We deliver to ${areas.map(({ name }) => name).join(", ")}`}
            error={errors.deliveryAreaId?.message}
          >
            {(control_) => (
              <Controller
                control={control}
                name="deliveryAreaId"
                render={({ field: { value, onChange } }) => (
                  <Select value={value === "" ? undefined : value} onValueChange={onChange}>
                    <SelectTrigger {...control_}>
                      <SelectValue placeholder="Choose your area" />
                    </SelectTrigger>
                    <SelectContent>
                      {areas.map((area) => (
                        <SelectItem key={area.id} value={area.id}>
                          {area.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </Field>
          <Field id="address-line" label="Address" hint="Door, street, building" error={errors.line?.message}>
            {(control_) => <Input {...control_} {...register("line")} autoComplete="street-address" />}
          </Field>
          <Field id="address-landmark" label="Landmark" error={errors.landmark?.message}>
            {(control_) => <Input {...control_} {...register("landmark")} />}
          </Field>
          <Field
            id="address-note"
            label="Note for delivery (optional)"
            hint="e.g. Call before coming"
            error={errors.note?.message}
          >
            {(control_) => <Input {...control_} {...register("note")} />}
          </Field>
          {isFirst || address?.isDefault ? null : (
            <div className="flex items-center gap-2.5 text-label font-normal">
              <Controller
                control={control}
                name="isDefault"
                render={({ field: { value, onChange, ref } }) => (
                  <Checkbox ref={ref} id="address-default" checked={value} onCheckedChange={onChange} />
                )}
              />
              <label htmlFor="address-default">Use as my default address</label>
            </div>
          )}
          {problem === undefined ? null : <Alert tone="problem" title={problem} />}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save address"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
