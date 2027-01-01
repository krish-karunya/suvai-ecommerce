import { ButtonSkeleton, FieldSkeleton, LoadingArea, Skeleton } from "@/ui/components/loading";

/** The customer pages while they load, with the cards and sizes of the real ones. */

/** Forms of C09 and C10, also shown while the browser checks for an earlier sign-in. */
export function LogInSkeleton({ label }: { label?: string }) {
  return (
    <LoadingArea {...(label !== undefined && { label })} className="flex flex-col gap-3.5">
      <FieldSkeleton />
      <FieldSkeleton />
      <Skeleton className="my-1 h-4 w-28 self-end" />
      <ButtonSkeleton />
      <Skeleton className="mx-auto h-3 w-8" />
      <ButtonSkeleton />
      <Skeleton className="mx-auto my-3.5 h-4 w-48" />
    </LoadingArea>
  );
}

export function SignUpSkeleton({ label }: { label?: string }) {
  return (
    <LoadingArea {...(label !== undefined && { label })} className="flex flex-col gap-3.5">
      <FieldSkeleton />
      <FieldSkeleton hint />
      <FieldSkeleton hint />
      <FieldSkeleton />
      <Skeleton className="my-0.5 h-5 w-56" />
      <ButtonSkeleton />
      <Skeleton className="mx-auto h-3 w-8" />
      <ButtonSkeleton />
    </LoadingArea>
  );
}

/** C11: here the title waits too, because it depends on the Google sign-in. */
export function GoogleSignUpSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-3.5">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="mb-1 h-4 w-64 max-w-full" />
      <FieldSkeleton />
      <FieldSkeleton hint />
      <Skeleton className="my-0.5 h-5 w-56" />
      <ButtonSkeleton />
    </LoadingArea>
  );
}

const PARAGRAPHS = [
  ["w-full", "w-11/12", "w-2/3"],
  ["w-full", "w-4/5"],
  ["w-11/12", "w-full", "w-1/2"],
];

/** C19 Information pages. The title is known before the text is. */
export function ArticleSkeleton({ title }: { title: string }) {
  return (
    <article className="flex flex-col gap-3 rounded-lg bg-surface p-5 shadow-sm lg:p-8">
      <h1 className="font-display text-h1">{title}</h1>
      <LoadingArea className="flex flex-col gap-7">
        <Skeleton className="h-3 w-32" />
        {PARAGRAPHS.map((lines, index) => (
          <div key={index} className="flex flex-col gap-3">
            <Skeleton className="mb-1 h-5 w-40" />
            {lines.map((width) => (
              <Skeleton key={width} className={`h-3.5 ${width}`} />
            ))}
          </div>
        ))}
      </LoadingArea>
    </article>
  );
}

const ACCOUNT_LINKS = [1, 2, 3, 4, 5];

/** C18 Account: who it is, the tabs and the open one. */
export function AccountSkeleton() {
  return (
    <LoadingArea className="flex flex-col gap-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-lg bg-surface p-4 shadow-sm">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        </div>
        <div className="hidden divide-y divide-line-200 rounded-lg bg-surface px-4 shadow-sm lg:block">
          {ACCOUNT_LINKS.map((key) => (
            <div key={key} className="flex h-13 items-center">
              <Skeleton className="h-3.5 w-36" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex gap-1 rounded-full bg-surface p-1 shadow-sm">
          <Skeleton className="h-11 flex-1 rounded-full" />
          <span className="flex-2" />
        </div>
        <div className="flex flex-col gap-3.5 rounded-lg bg-surface p-4 shadow-sm lg:p-6">
          <FieldSkeleton />
          <FieldSkeleton hint />
          <ButtonSkeleton className="w-20" />
        </div>
      </div>
    </LoadingArea>
  );
}

/** C18 Security on a page of its own (FR-050). */
export function NewPasswordSkeleton() {
  return (
    <LoadingArea className="mx-auto flex max-w-120 flex-col gap-3.5 rounded-lg bg-surface p-5 shadow-sm lg:p-8">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-56" />
      <FieldSkeleton />
      <FieldSkeleton hint />
      <FieldSkeleton />
      <ButtonSkeleton />
    </LoadingArea>
  );
}
