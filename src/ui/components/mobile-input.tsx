import { Input } from "./input";

import type { ComponentProps } from "react";

/** An Indian mobile number with a fixed "+91" in front. */
export function MobileInput(props: Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-3 left-3.5 flex items-center border-r border-line-200 pr-2.5 text-button text-ink-600"
      >
        +91
      </span>
      <Input {...props} type="tel" inputMode="tel" autoComplete="tel-national" className="pl-16" />
    </div>
  );
}
