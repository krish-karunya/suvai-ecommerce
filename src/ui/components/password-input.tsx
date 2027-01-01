"use client";

import { useState, type ComponentProps } from "react";

import { Input } from "./input";

/** A password field whose text can be shown while typing. */
export function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-18" />
      <button
        type="button"
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => {
          setVisible(!visible);
        }}
        className="absolute inset-y-0 right-0 flex w-16 items-center justify-center rounded-md text-caption font-bold text-brand-700"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
