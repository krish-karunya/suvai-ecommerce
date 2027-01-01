import { GOOGLE_START_PATH } from "@/shared/paths";
import { Button } from "@/ui/components/button";

/** The line between the mobile log-in and Google (C09, C10). */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-caption text-ink-600" aria-hidden>
      <span className="h-px flex-1 bg-line-200" />
      or
      <span className="h-px flex-1 bg-line-200" />
    </div>
  );
}

/**
 * "Continue with Google" (FR-047). A plain link, not a client-side navigation: the
 * server sends the browser on to Google (API-017).
 */
export function GoogleButton({ returnTo }: Readonly<{ returnTo: string }>) {
  const href =
    returnTo === "/" ? GOOGLE_START_PATH : `${GOOGLE_START_PATH}?returnTo=${encodeURIComponent(returnTo)}`;
  return (
    <Button asChild variant="outline" className="w-full text-ink-900 inset-ring-line-300">
      <a href={href}>
        <span
          aria-hidden
          className="flex size-6 items-center justify-center rounded-full bg-cream-050 text-label font-extrabold text-brand-700"
        >
          G
        </span>
        Continue with Google
      </a>
    </Button>
  );
}

/** What the log-in page says when Google sign-in came back without signing in (API-017, API-018). */
const GOOGLE_PROBLEMS: Record<string, string> = {
  google: "Google sign-in didn't work. Please try again, or log in with your mobile number.",
  "google-cancelled": "Google sign-in was cancelled.",
  "google-unavailable": "Google sign-in isn't available here yet. Please log in with your mobile number.",
  "google-expired": "That took too long. Please continue with Google again.",
  disabled: "Please call the shop to use this account.",
};

export function googleProblemOf(reason: string | null): string | undefined {
  return reason !== null && Object.hasOwn(GOOGLE_PROBLEMS, reason) ? GOOGLE_PROBLEMS[reason] : undefined;
}
