import { Label } from "radix-ui";

import { cn } from "@/ui/lib/cn";

import type { ReactNode } from "react";

/** Attributes that tie a control to its label and message. Spread them on the control. */
export interface FieldControlProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface FieldProps {
  id: string;
  label: string;
  /** Shown under the control until there is an error. */
  hint?: string | undefined;
  /** The exact PRD message. */
  error?: string | undefined;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/** Label above, control, then the hint or the error below (design system: Input). */
export function Field({ id, label, hint, error, className, children }: FieldProps) {
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label.Root htmlFor={id} className="text-label">
        {label}
      </Label.Root>
      {children({
        id,
        ...(error ? { "aria-invalid": true } : {}),
        ...(message ? { "aria-describedby": messageId } : {}),
      })}
      {message ? (
        <p
          id={messageId}
          className={cn("text-caption", error ? "text-tomato-600" : "text-ink-600")}
          {...(error ? { role: "alert" } : {})}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
