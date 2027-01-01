"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { formatRupees } from "@/shared/money";
import {
  deliveryAreaSchema,
  deliveryFormSchema,
  type AdminSettings,
  type DeliveryAreaRecord,
} from "@/shared/schemas/settings";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Chip } from "@/ui/components/chip";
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
import { Spinner } from "@/ui/components/loading";
import { Switch } from "@/ui/components/switch";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { cn } from "@/ui/lib/cn";

import { handleAdminSignInError } from "../admin-session";
import { AreaDialog } from "./area-dialog";
import { useSettings } from "./settings-context";
import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

const formSchema = z.strictObject({ delivery: deliveryFormSchema });
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

const PAISE_PER_RUPEE = 100;

const MODES = [
  { value: "FIXED", label: "Same charge everywhere", hint: "One charge for every area" },
  { value: "PER_AREA", label: "Charge by area", hint: "Each area has its own charge" },
] as const;

interface DeliveryTabProps {
  settings: AdminSettings;
  areas: DeliveryAreaRecord[];
}

/** Where the shop delivers and what it charges (FR-025). There is no free delivery in V1 (DEC-29). */
export function DeliveryTab({ settings, areas }: DeliveryTabProps) {
  const { changed } = useSettings();
  const { register, handleSubmit, setError, control, formState } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      delivery: {
        chargeMode: settings.delivery.chargeMode,
        fixedChargePaise: settings.delivery.fixedChargePaise / PAISE_PER_RUPEE,
      },
    },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const { save, problem } = useTabSave(setError);
  const mode = useWatch({ control, name: "delivery.chargeMode" });
  const perArea = mode === "PER_AREA";

  const [editing, setEditing] = useState<DeliveryAreaRecord | "new">();
  const [removing, setRemoving] = useState<DeliveryAreaRecord>();
  const [busyId, setBusyId] = useState<string>();
  // The switch moves at once, and back again if the change is refused.
  const [, startSwitching] = useTransition();
  const [switching, setSwitching] = useOptimistic<{ id: string; active: boolean } | null>(null);
  const [areaProblem, setAreaProblem] = useState<string>();
  const activeCount = areas.filter(({ active }) => active).length;

  function setActive(area: DeliveryAreaRecord, active: boolean) {
    setAreaProblem(undefined);
    startSwitching(async () => {
      setSwitching({ id: area.id, active });
      await saveActive(area, active);
    });
  }

  async function saveActive(area: DeliveryAreaRecord, active: boolean) {
    try {
      await callApi({
        area: "admin",
        path: `/api/admin/delivery-areas/${area.id}`,
        method: "PATCH",
        body: { active, version: area.version },
        response: deliveryAreaSchema,
      });
      changed(active ? `${area.name} switched on` : `${area.name} switched off`);
    } catch (error) {
      if (!handleAdminSignInError(error)) {
        setAreaProblem(messageOf(error));
      }
    }
  }

  async function remove(area: DeliveryAreaRecord) {
    setAreaProblem(undefined);
    setBusyId(area.id);
    try {
      await callApi({
        area: "admin",
        path: `/api/admin/delivery-areas/${area.id}`,
        method: "DELETE",
        response: z.undefined(),
      });
      setRemoving(undefined);
      changed(`${area.name} deleted`);
    } catch (error) {
      setRemoving(undefined);
      if (!handleAdminSignInError(error)) {
        setAreaProblem(
          error instanceof ApiError && error.code === "IN_USE"
            ? `${area.name}: ${error.message}`
            : messageOf(error),
        );
      }
    } finally {
      setBusyId(undefined);
    }
  }

  return (
    <>
      <SettingsPanel
        onSubmit={(event) => {
          void handleSubmit((output) => save(output))(event);
        }}
        saving={isSubmitting}
        dirty={isDirty}
        problem={problem}
        aside={
          <AsideCard title="Customers see">
            <p className="text-caption text-ink-600">
              {activeCount === 0
                ? "No area is switched on, so no one can check out."
                : `${String(activeCount)} ${activeCount === 1 ? "area" : "areas"} to choose from at checkout, with the charge shown before they place the order.`}
            </p>
            <p className="text-caption text-ink-600">Changes apply to new orders only.</p>
          </AsideCard>
        }
      >
        <SettingsCard title="Delivery charge" description="Every order pays a delivery charge.">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">How the charge is worked out</legend>
            <Controller
              control={control}
              name="delivery.chargeMode"
              render={({ field: { value, onChange } }) => (
                <div className="grid gap-2 md:grid-cols-2">
                  {MODES.map((option) => (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer flex-col rounded-md px-4 py-3 inset-ring-[1.5px] has-focus-visible:outline-2",
                        value === option.value
                          ? "bg-brand-100 inset-ring-brand-700"
                          : "bg-surface inset-ring-line-300",
                      )}
                    >
                      <input
                        type="radio"
                        name="delivery.chargeMode"
                        value={option.value}
                        checked={value === option.value}
                        onChange={() => {
                          onChange(option.value);
                        }}
                        className="sr-only"
                      />
                      <b>{option.label}</b>
                      <span className="text-caption text-ink-600">{option.hint}</span>
                    </label>
                  ))}
                </div>
              )}
            />
          </fieldset>
          {perArea ? (
            <p className="text-caption text-ink-600">Set each area&apos;s charge in the list below.</p>
          ) : (
            <Field
              id="delivery-fixed-charge"
              label="Delivery charge (₹)"
              hint="₹0 to ₹500"
              error={errors.delivery?.fixedChargePaise?.message}
              className="max-w-xs"
            >
              {(field) => (
                <Input
                  {...field}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  {...register("delivery.fixedChargePaise", { valueAsNumber: true })}
                />
              )}
            </Field>
          )}
        </SettingsCard>

        <SettingsCard
          title="Delivery areas"
          description="Customers choose one of the areas switched on. An area in use can't be deleted — switch it off."
          action={
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => {
                setEditing("new");
              }}
            >
              <Plus aria-hidden />
              Add area
            </Button>
          }
        >
          {areaProblem === undefined ? null : <Alert tone="problem" title={areaProblem} />}
          {areas.length === 0 ? (
            <p className="text-ink-600">No areas yet. Add the areas the shop delivers to.</p>
          ) : (
            <ul className="flex flex-col">
              {areas.map((area) => (
                <li
                  key={area.id}
                  className="flex items-center gap-2 border-t border-line-200 py-2 first:border-t-0"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <b className={cn("break-words", !area.active && "text-ink-600")}>{area.name}</b>
                      {area.active ? null : <Chip>Off</Chip>}
                    </span>
                    <span className="text-caption text-ink-600">
                      {[area.pincode, perArea ? `Charge ${formatRupees(area.chargePaise)}` : null]
                        .filter(Boolean)
                        .join(" · ") || "No pincode"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {switching?.id === area.id ? <Spinner className="mr-1 text-brand-700" /> : null}
                    <Switch
                      checked={switching?.id === area.id ? switching.active : area.active}
                      disabled={switching !== null || busyId === area.id}
                      onCheckedChange={(active) => {
                        setActive(area, active);
                      }}
                      aria-label={`Deliver to ${area.name}`}
                    />
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      aria-label={`Edit ${area.name}`}
                      onClick={() => {
                        setEditing(area);
                      }}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      className="text-tomato-600 hover:text-tomato-700"
                      aria-label={`Delete ${area.name}`}
                      disabled={busyId === area.id}
                      onClick={() => {
                        setRemoving(area);
                      }}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>
      </SettingsPanel>

      {editing === undefined ? null : (
        <AreaDialog
          key={editing === "new" ? "new" : editing.id}
          area={editing === "new" ? undefined : editing}
          perArea={perArea}
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(undefined);
            }
          }}
          onSaved={(message) => {
            setEditing(undefined);
            changed(message);
          }}
        />
      )}

      <Dialog
        open={removing !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Delete {removing?.name}?</DialogTitle>
          <DialogDescription>
            Only an area no order or saved address has used can be deleted. Otherwise switch it off.
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              busy={removing !== undefined && busyId === removing.id}
              onClick={() => {
                if (removing) {
                  void remove(removing);
                }
              }}
            >
              {removing !== undefined && busyId === removing.id ? "Deleting…" : "Delete area"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
