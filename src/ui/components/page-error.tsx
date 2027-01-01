"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { useTransition } from "react";

import { Button } from "./button";
import { EmptyState } from "./empty-state";

/** Shown in place of a page that couldn't be loaded (C20). The server has logged the reason. */
export function PageError({ retry }: { retry: () => void }) {
  const [retrying, startTransition] = useTransition();
  return (
    <main className="page-width flex flex-1 items-center justify-center py-8">
      <div role="alert" className="w-full max-w-120 rounded-lg bg-surface shadow-sm">
        <EmptyState
          as="h1"
          icon={TriangleAlert}
          tint="tomato"
          title="Something went wrong"
          text="This page couldn't be loaded. Please try again."
          actions={
            <Button
              busy={retrying}
              onClick={() => {
                startTransition(retry);
              }}
            >
              {retrying ? (
                "Trying again…"
              ) : (
                <>
                  <RotateCw aria-hidden />
                  Retry
                </>
              )}
            </Button>
          }
        />
      </div>
    </main>
  );
}
