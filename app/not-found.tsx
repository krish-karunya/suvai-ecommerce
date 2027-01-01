import { SearchX } from "lucide-react";
import Link from "next/link";

import { Button } from "@/ui/components/button";
import { EmptyState } from "@/ui/components/empty-state";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <EmptyState
        as="h1"
        icon={SearchX}
        tint="peach"
        title="Page not found"
        text="This page doesn't exist or has moved."
        actions={
          <Button asChild>
            <Link href="/">Go to home</Link>
          </Button>
        }
      />
    </main>
  );
}
