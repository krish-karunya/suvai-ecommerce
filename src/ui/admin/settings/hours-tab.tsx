"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { z } from "zod";

import { shopStatus, type OpeningSettings } from "@/domain/availability";
import { indiaDate } from "@/shared/dates";
import {
  datesBetween,
  formatHolidayRange,
  groupHolidays,
  MAX_HOLIDAY_RANGE_DAYS,
  type Holiday,
} from "@/shared/holidays";
import {
  holidaysSectionSchema,
  hoursSectionSchema,
  MAX_HOLIDAYS,
  type AdminSettings,
} from "@/shared/schemas/settings";
import { splitStatusMessage, type ShopState, type ShopStatus } from "@/shared/shop";
import { Button } from "@/ui/components/button";
import { Dot } from "@/ui/components/chip";
import { Field } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { Switch } from "@/ui/components/switch";
import { cn } from "@/ui/lib/cn";

import { AsideCard, SettingsCard, SettingsPanel, useTabSave } from "./settings-panel";

const formSchema = z.strictObject({ hours: hoursSectionSchema, holidays: holidaysSectionSchema });
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** The week as the shop thinks of it: Monday first. Each entry is the day's place in the form. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
/** A day switched on again starts from the usual hours (P-18). */
const USUAL_OPEN = "08:00";
const USUAL_CLOSE = "21:00";
const MINUTE_MS = 60_000;

/** Hours, holidays, the same-day cut-off and the pause switch (FR-024, BR-027). */
export function HoursTab({ settings }: { settings: AdminSettings }) {
  const { register, handleSubmit, setError, control, formState } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      hours: {
        weeklyHours: settings.hours.weeklyHours.map(({ day, closed, open, close }) => ({
          day,
          closed,
          open: open ?? USUAL_OPEN,
          close: close ?? USUAL_CLOSE,
        })),
        sameDayCutoff: settings.hours.sameDayCutoff,
        paused: settings.hours.paused,
        pauseMessage: settings.hours.pauseMessage ?? "",
      },
      holidays: { holidays: settings.holidays.holidays },
    },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const { save, problem } = useTabSave(setError);
  const holidays = useFieldArray({ control, name: "holidays.holidays" });
  const values = useWatch({ control });
  const paused = values.hours?.paused ?? false;

  return (
    <SettingsPanel
      onSubmit={(event) => {
        void handleSubmit(({ hours, holidays: holidaySection }) =>
          save({
            // A closed day keeps no times.
            hours: {
              ...hours,
              weeklyHours: hours.weeklyHours.map((entry) =>
                entry.closed ? { ...entry, open: null, close: null } : entry,
              ),
            },
            holidays: holidaySection,
          }),
        )(event);
      }}
      saving={isSubmitting}
      dirty={isDirty}
      problem={problem}
      aside={<CustomersSee values={values} />}
    >
      <SettingsCard
        title="Weekly hours"
        description="Orders can be placed any time; these are the delivery hours."
      >
        <ul className="flex flex-col">
          {WEEK.map((index) => {
            const closed = values.hours?.weeklyHours?.[index]?.closed ?? false;
            const dayErrors = errors.hours?.weeklyHours?.[index];
            const name = DAY_NAMES[index] ?? "";
            return (
              <li
                key={index}
                className="flex flex-col gap-1 border-t border-line-200 py-2.5 first:border-t-0 first:pt-0"
              >
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                  <b className="flex-1 md:w-28 md:flex-none">{name}</b>
                  {closed ? (
                    <span className="order-last basis-full text-ink-600 md:order-none md:basis-auto">
                      Closed all day
                    </span>
                  ) : (
                    <span className="order-last flex basis-full items-center gap-2 md:order-none md:basis-auto">
                      <Input
                        type="time"
                        aria-label={`${name} opening time`}
                        className="h-10 w-0 min-w-0 flex-1 px-2.5 md:w-36 md:flex-none md:px-3.5"
                        aria-invalid={dayErrors?.open ? true : undefined}
                        {...register(`hours.weeklyHours.${index}.open`)}
                      />
                      <span className="text-ink-600">to</span>
                      <Input
                        type="time"
                        aria-label={`${name} closing time`}
                        className="h-10 w-0 min-w-0 flex-1 px-2.5 md:w-36 md:flex-none md:px-3.5"
                        aria-invalid={dayErrors?.close ? true : undefined}
                        {...register(`hours.weeklyHours.${index}.close`)}
                      />
                    </span>
                  )}
                  <label className="flex min-h-11 items-center gap-2 text-label md:ml-auto">
                    <Controller
                      control={control}
                      name={`hours.weeklyHours.${index}.closed`}
                      render={({ field: { value, onChange, ref } }) => (
                        <Switch
                          ref={ref}
                          checked={!value}
                          onCheckedChange={(open) => {
                            onChange(!open);
                          }}
                          aria-label={`${name} open`}
                        />
                      )}
                    />
                    <span aria-hidden>{closed ? "Closed" : "Open"}</span>
                  </label>
                </div>
                {dayErrors?.close?.message === undefined ? null : (
                  <p role="alert" className="text-caption text-tomato-600">
                    {dayErrors.close.message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-line-200 pt-3.5">
          <label htmlFor="hours-cutoff" className="min-w-28 font-bold whitespace-nowrap">
            Same-day cut-off
          </label>
          <Input
            id="hours-cutoff"
            type="time"
            className="h-10 w-36"
            aria-describedby="hours-cutoff-message"
            aria-invalid={errors.hours?.sameDayCutoff ? true : undefined}
            {...register("hours.sameDayCutoff")}
          />
          <p
            id="hours-cutoff-message"
            className={cn("text-caption", errors.hours?.sameDayCutoff ? "text-tomato-600" : "text-ink-600")}
          >
            {errors.hours?.sameDayCutoff?.message ??
              "Orders after this are delivered from the next opening time"}
          </p>
        </div>
      </SettingsCard>

      <HolidaysCard
        holidays={values.holidays?.holidays?.filter(isHoliday) ?? []}
        errors={errors.holidays}
        onAdd={(added) => {
          holidays.append(added);
        }}
        onRemove={(dates) => {
          const current = values.holidays?.holidays ?? [];
          holidays.remove(
            current.flatMap((entry, index) => (entry.date && dates.includes(entry.date) ? [index] : [])),
          );
        }}
      />

      <SettingsCard title="Pause orders">
        <label className="flex items-start gap-3">
          <Controller
            control={control}
            name="hours.paused"
            render={({ field: { value, onChange, ref } }) => (
              <Switch
                ref={ref}
                checked={value}
                onCheckedChange={onChange}
                className="mt-0.5 data-[state=checked]:bg-tomato-600"
              />
            )}
          />
          <span className="flex flex-col">
            <b>Pause orders</b>
            <span className="text-caption text-ink-600">
              Customers can still browse and plan. Placing an order is stopped until you switch this off and
              save.
            </span>
          </span>
        </label>
        {paused ? (
          <Field
            id="hours-pause-message"
            label="Message customers see"
            hint="e.g. Closed for Pongal till 16 Jan"
            error={errors.hours?.pauseMessage?.message}
          >
            {(field) => <Input {...field} {...register("hours.pauseMessage")} maxLength={120} />}
          </Field>
        ) : null}
      </SettingsCard>
    </SettingsPanel>
  );
}

function isHoliday(entry: Partial<Holiday> | undefined): entry is Holiday {
  return typeof entry?.date === "string";
}

interface HolidaysCardProps {
  holidays: Holiday[];
  errors: FieldErrors<FormInput>["holidays"];
  onAdd: (holidays: Holiday[]) => void;
  onRemove: (dates: string[]) => void;
}

/** Holidays are entered as a range and saved one day each (DEC-74). */
function HolidaysCard({ holidays, errors, onAdd, onRemove }: HolidaysCardProps) {
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string>();
  const today = indiaDate(new Date());
  const ranges = groupHolidays(holidays);
  // A past day refused by the server, or a list-wide rule.
  const saveErrors = [
    errors?.holidays?.message,
    errors?.holidays?.root?.message,
    ...(Array.isArray(errors?.holidays)
      ? errors.holidays.map((entry: { date?: { message?: string } } | undefined) => entry?.date?.message)
      : []),
  ].filter((message): message is string => message !== undefined);

  function add() {
    const last = to === "" ? from : to;
    if (from === "") {
      setProblem("Choose the first day");
      return;
    }
    if (from < today) {
      setProblem("Choose today or a later date");
      return;
    }
    if (last < from) {
      setProblem("The last day must be on or after the first day");
      return;
    }
    const dates = datesBetween(from, last);
    if (dates.length > MAX_HOLIDAY_RANGE_DAYS) {
      setProblem(`Up to ${String(MAX_HOLIDAY_RANGE_DAYS)} days at a time. For a longer break, pause orders`);
      return;
    }
    const taken = new Set(holidays.map(({ date }) => date));
    const fresh = dates.filter((date) => !taken.has(date));
    if (fresh.length === 0) {
      setProblem("These days are already holidays");
      return;
    }
    if (holidays.length + fresh.length > MAX_HOLIDAYS) {
      setProblem(`Up to ${String(MAX_HOLIDAYS)} holidays. Remove past ones first`);
      return;
    }
    const trimmed = note.trim();
    onAdd(fresh.map((date) => ({ date, note: trimmed === "" ? null : trimmed })));
    setAdding(false);
    setFrom("");
    setTo("");
    setNote("");
    setProblem(undefined);
  }

  return (
    <SettingsCard
      title="Holidays"
      description="The shop is closed on these days. Orders placed before are delivered after."
      action={
        adding ? null : (
          <Button
            type="button"
            variant="text"
            size="sm"
            onClick={() => {
              setAdding(true);
            }}
          >
            <Plus aria-hidden />
            Add holiday
          </Button>
        )
      }
    >
      {adding ? (
        <div className="flex flex-col gap-3 rounded-md bg-cream-050 p-3.5 inset-ring inset-ring-line-200">
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="holiday-from" label="First day">
              {(field) => (
                <Input
                  {...field}
                  type="date"
                  min={today}
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value);
                  }}
                />
              )}
            </Field>
            <Field id="holiday-to" label="Last day" hint="Leave empty for one day">
              {(field) => (
                <Input
                  {...field}
                  type="date"
                  min={from === "" ? today : from}
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Field id="holiday-note" label="Name (optional)" hint="e.g. Pongal">
            {(field) => (
              <Input
                {...field}
                maxLength={100}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                }}
              />
            )}
          </Field>
          {problem === undefined ? null : (
            <p role="alert" className="text-caption text-tomato-600">
              {problem}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => {
                setAdding(false);
                setProblem(undefined);
              }}
            >
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={add}>
              Add to list
            </Button>
          </div>
        </div>
      ) : null}

      {ranges.length === 0 ? (
        <p className="text-ink-600">No holidays planned.</p>
      ) : (
        <ul className="flex flex-col">
          {ranges.map((range) => {
            const past = range.to < today;
            return (
              <li
                key={range.from}
                className={cn(
                  "flex flex-wrap items-center gap-x-4 border-t border-line-200 py-2 first:border-t-0",
                  past && "text-ink-500",
                )}
              >
                <b className="w-40">{formatHolidayRange(range)}</b>
                <span className="flex-1">
                  {range.note ?? ""}
                  {past ? <span className="ml-1.5 text-caption">(past)</span> : null}
                </span>
                <Button
                  type="button"
                  variant="text"
                  size="sm"
                  className="text-tomato-600 hover:text-tomato-700"
                  aria-label={`Remove ${formatHolidayRange(range)}`}
                  onClick={() => {
                    onRemove(range.dates);
                  }}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {saveErrors.length === 0 ? null : (
        <p role="alert" className="text-caption text-tomato-600">
          {[...new Set(saveErrors)].join(". ")}
        </p>
      )}
    </SettingsCard>
  );
}

const PREVIEW: Record<ShopState, string> = {
  OPEN: "bg-brand-100 text-brand-700",
  CLOSED: "bg-neutral-100 text-ink-600",
  PAUSED: "bg-tomato-100 text-tomato-700",
};

type WatchedValues = ReturnType<typeof useWatch<FormInput>>;

/** What the banner will say once saved, worked out the way the shop pages do it (DEC-74). */
function CustomersSee({ values }: { values: WatchedValues }) {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const tick = () => {
      setNow(new Date());
    };
    const timer = window.setInterval(tick, MINUTE_MS);
    queueMicrotask(tick);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  let status: ShopStatus | undefined;
  if (now) {
    const settings: OpeningSettings = {
      weeklyHours: (values.hours?.weeklyHours ?? []).map((entry, day) => ({
        day: entry.day ?? day,
        closed: entry.closed ?? true,
        open: entry.open ?? null,
        close: entry.close ?? null,
      })),
      holidays: (values.holidays?.holidays ?? []).filter(isHoliday).map(({ date }) => date),
      sameDayCutoff: values.hours?.sameDayCutoff ?? "18:00",
      paused: values.hours?.paused ?? false,
      pauseMessage: values.hours?.pauseMessage?.trim() ?? null,
    };
    status = shopStatus(now, settings);
  }
  const parts = status ? splitStatusMessage(status.message) : undefined;

  return (
    <AsideCard title="Customers see">
      {status && parts ? (
        <p
          className={cn(
            "flex items-start gap-1.5 rounded-md px-3 py-2.5 text-caption",
            PREVIEW[status.state],
          )}
        >
          <Dot className="mt-1" />
          <span>
            <b>{parts.headline}</b>
            {parts.detail === null ? null : <span className="text-ink-900"> · {parts.detail}</span>}
          </span>
        </p>
      ) : (
        <p className="h-10 rounded-md bg-neutral-100" aria-hidden />
      )}
      <p className="text-caption text-ink-600">
        Right now, with the changes on this page. Shown after you save.
      </p>
    </AsideCard>
  );
}
