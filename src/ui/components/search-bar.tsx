"use client";

import { Search, X } from "lucide-react";
import Form from "next/form";
import { useRef, useState } from "react";

import { cn } from "@/ui/lib/cn";

/** FR-002 accepts up to 50 characters. */
const MAX_QUERY_LENGTH = 50;

interface SearchBarProps {
  defaultValue?: string;
  className?: string;
}

/** One search for dishes and products (FR-002). Opens the results page, C02. */
export function SearchBar({ defaultValue = "", className }: SearchBarProps) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Form
      action="/search"
      role="search"
      className={cn(
        "flex h-12 items-center gap-2 rounded-full bg-surface pr-1 pl-3.5 text-ink-500 shadow-sm lg:gap-2.5 lg:pl-4",
        "focus-within:outline-3 focus-within:outline-(--focus-ring)",
        className,
      )}
    >
      <Search className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
      <input
        ref={inputRef}
        name="q"
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={MAX_QUERY_LENGTH}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
        placeholder="Search dishes or groceries"
        aria-label="Search dishes or groceries, in English or Tamil"
        className="h-full min-w-0 flex-1 bg-transparent text-label font-medium text-ink-900 outline-none placeholder:text-ink-500 lg:text-button lg:font-medium"
      />
      {value === "" ? (
        <span className="mr-1.5 rounded-full bg-brand-100 px-1.5 py-0.5 text-tiny whitespace-nowrap text-ink-600 lg:px-2">
          English · <span lang="ta">தமிழ்</span>
        </span>
      ) : (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            inputRef.current?.focus();
          }}
          className="flex size-11 items-center justify-center rounded-full"
        >
          <X className="size-4.5" aria-hidden />
        </button>
      )}
    </Form>
  );
}
