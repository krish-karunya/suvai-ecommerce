import { ButtonSkeleton, FieldSkeleton, LoadingArea, Skeleton } from "@/ui/components/loading";

/** The admin pages while they load, with the cards and sizes of the real ones. */

/** Any page without a shape of its own: one card with a few lines. */
export function CardSkeleton() {
  return (
    <LoadingArea className="flex flex-col items-center gap-3 rounded-lg bg-surface px-4 py-12 shadow-sm">
      <Skeleton className="mb-1 size-19 rounded-full" />
      <Skeleton className="h-5 w-36" />
      <Skeleton className="h-3.5 w-60 max-w-full" />
    </LoadingArea>
  );
}

/** A01. */
export function AdminLoginSkeleton({ label }: { label?: string }) {
  return (
    <LoadingArea {...(label !== undefined && { label })} className="flex flex-col gap-4">
      <FieldSkeleton />
      <FieldSkeleton />
      <ButtonSkeleton />
    </LoadingArea>
  );
}

export function AdminPasswordSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-4">
      <Skeleton className="h-4 w-56" />
      <FieldSkeleton />
      <FieldSkeleton hint />
      <FieldSkeleton />
      <ButtonSkeleton />
    </LoadingArea>
  );
}

const TABS = [1, 2, 3, 4, 5, 6];

/** A16 Settings: the tabs, a card of fields, and the box beside it with Save. */
export function SettingsSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-5">
      <Skeleton className="h-4 w-32 lg:h-8" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-5">
        <div className="flex gap-2 overflow-hidden lg:flex-col lg:gap-0.5 lg:rounded-lg lg:bg-surface lg:p-2.5 lg:shadow-sm">
          {TABS.map((key) => (
            <div
              key={key}
              className="flex h-11 shrink-0 items-center rounded-full bg-surface px-4 lg:rounded-md lg:px-3"
            >
              <Skeleton className="h-3.5 w-24" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-5">
          <div className="flex flex-col gap-3.5 rounded-lg bg-surface p-4 shadow-sm lg:p-5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-3 w-60 max-w-full" />
            <FieldSkeleton />
            <FieldSkeleton hint />
            <FieldSkeleton />
            <FieldSkeleton hint />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 rounded-lg bg-surface p-4 shadow-sm">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <ButtonSkeleton />
          </div>
        </div>
      </div>
    </LoadingArea>
  );
}

const ACCOUNTS = [1, 2];

/** A17 Admin accounts: the button and two account cards. */
export function AdminAccountsSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-3.5 w-52" />
        <ButtonSkeleton className="ml-auto h-9 w-28" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {ACCOUNTS.map((key) => (
          <div key={key} className="flex flex-col gap-3 rounded-xl bg-surface p-4.5 shadow-sm">
            <div className="flex items-start gap-3">
              <Skeleton className="size-11.5 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2 pt-1">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-3.5 w-36" />
              </div>
              <Skeleton className="mt-1.5 h-6.5 w-11 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-48" />
            <ButtonSkeleton className="h-9 w-36" />
          </div>
        ))}
      </div>
    </LoadingArea>
  );
}

/** Bottom of the laptop menu, while it reads who is signed in. */
export function SignedInAdminSkeleton() {
  return (
    <div aria-hidden className="flex min-h-15 items-center gap-2.5 border-t border-white/14 px-2 pt-3.5">
      <Skeleton className="size-9 shrink-0 rounded-full bg-white/14" />
      <span className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-24 bg-white/14" />
        <Skeleton className="h-3 w-16 bg-white/14" />
      </span>
    </div>
  );
}

const CATEGORY_ROWS = [1, 2, 3, 4, 5, 6];

/** A09 Categories: the tabs, the list and, on laptops, the form beside it. */
export function CategoriesSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-4 w-52" />
        <ButtonSkeleton className="ml-auto h-11 w-40" />
      </div>
      <Skeleton className="h-11 w-full max-w-md rounded-full" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-5">
        <div className="flex flex-col rounded-lg bg-surface p-2 shadow-sm">
          {CATEGORY_ROWS.map((row) => (
            <div
              key={row}
              className="flex items-center gap-3 border-t border-line-200 px-2 py-3 first:border-t-0"
            >
              <Skeleton className="size-5" />
              <Skeleton className="size-11 rounded-md" />
              <span className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-20" />
              </span>
              <Skeleton className="h-6.5 w-11 rounded-full" />
            </div>
          ))}
        </div>
        <div className="hidden flex-col gap-3.5 rounded-lg bg-surface p-5 shadow-sm lg:flex">
          <Skeleton className="h-6 w-36" />
          <FieldSkeleton />
          <FieldSkeleton hint />
          <ButtonSkeleton />
        </div>
      </div>
    </LoadingArea>
  );
}
