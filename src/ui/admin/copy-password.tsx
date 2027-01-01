"use client";

import { useState } from "react";

import { Button } from "@/ui/components/button";

/** Shows a temporary password large enough to read out, with a button to copy it. */
export function CopyPassword({ password }: { password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-md bg-cream-050 py-2 pr-2 pl-4 inset-ring inset-ring-line-200">
      <output className="min-w-0 flex-1 font-mono text-h3 select-all">{password}</output>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          navigator.clipboard.writeText(password).then(
            () => {
              setCopied(true);
            },
            // Not allowed in this browser: the text can still be selected and copied by hand.
            () => undefined,
          );
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
