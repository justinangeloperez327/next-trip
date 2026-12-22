import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="space-y-4 py-12 text-center">
      <h1 className="text-ink text-3xl font-bold tracking-tight">We can&apos;t find that page</h1>
      <p className="text-muted-foreground text-sm">
        The link may be wrong, or the trip or day may have been removed.
      </p>
      <Button asChild>
        <Link href="/">See your trips</Link>
      </Button>
    </div>
  );
}
