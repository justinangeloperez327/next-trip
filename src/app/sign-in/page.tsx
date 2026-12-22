import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GoogleSignIn } from "@/components/google-sign-in";
import { getViewer, safeNextPath } from "@/lib/access";
import { authConfig } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="space-y-1">
        <h1 className="text-ink text-3xl font-bold tracking-tight">Sign in to Next Trip</h1>
        <p className="text-muted-foreground text-sm">
          See your own trips and the ones you&apos;re invited to.
        </p>
      </div>
      <Suspense fallback={<div className="bg-muted h-10 w-56 animate-pulse rounded-md" />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const query = await searchParams;
  const next = safeNextPath(query.next);
  const viewer = await getViewer();
  if (viewer.kind !== "signed-out") redirect(next);

  if (!authConfig()) {
    return (
      <p role="alert" className="text-sm">
        Sign-in is unavailable right now because one of the site&apos;s settings is missing. Your
        trips are safe.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {query.error && (
        <p role="alert" className="text-destructive text-sm">
          {query.error === "access_denied"
            ? "Google sign-in was cancelled. Try again when you're ready."
            : "Google sign-in didn't finish. Try again."}
        </p>
      )}
      <GoogleSignIn next={next} />
    </div>
  );
}
