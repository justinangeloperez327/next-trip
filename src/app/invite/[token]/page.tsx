import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";

import { joinTrip } from "@/app/people-actions";
import { GoogleSignIn } from "@/components/google-sign-in";
import { Button } from "@/components/ui/button";
import { getTripAccess, getViewer } from "@/lib/access";
import { formatRange } from "@/lib/dates";
import { siteOwner } from "@/lib/people";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Trip invite",
  robots: { index: false },
  // The address is the invite itself, so don't pass it to other sites.
  referrer: "same-origin",
};

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <div className="mx-auto max-w-md py-8">
      <Suspense fallback={<div className="bg-muted h-48 animate-pulse rounded-xl" />}>
        <Invite params={params} />
      </Suspense>
    </div>
  );
}

async function Invite({ params }: Pick<PageProps<"/invite/[token]">, "params">) {
  const { token } = await params;
  const viewer = await getViewer();
  if (viewer.kind === "open") redirect("/");

  const invite = await prisma.tripInvite.findUnique({
    where: { token },
    select: {
      expiresAt: true,
      role: true,
      trip: {
        select: {
          id: true,
          title: true,
          destination: true,
          startDate: true,
          endDate: true,
          owner: { select: { name: true } },
        },
      },
    },
  });
  if (!invite || invite.expiresAt < new Date()) {
    return (
      <div className="space-y-4">
        <h1 className="text-ink text-3xl font-bold tracking-tight">This invite has ended</h1>
        <p className="text-sm">Ask the person who sent it for a new link.</p>
        <Button asChild variant="outline">
          <Link href="/">See your trips</Link>
        </Button>
      </div>
    );
  }

  const { trip } = invite;
  if (await getTripAccess(viewer, trip.id)) redirect(`/trips/${trip.id}`);
  const owner = trip.owner ?? (await siteOwner());

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">
          {owner ? `${owner.name} invited you to` : "You're invited to"}
        </p>
        <h1 className="text-ink text-3xl font-bold tracking-tight">{trip.title}</h1>
        <div className="text-muted-foreground space-y-1 text-sm">
          <p className="flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {trip.destination}
          </p>
          <p className="flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden />
            {formatRange(trip.startDate, trip.endDate)}
          </p>
        </div>
      </div>
      {viewer.kind === "user" ? (
        <form action={joinTrip.bind(null, token)} className="space-y-3">
          <Button type="submit" size="lg">
            Join trip
          </Button>
          <p className="text-muted-foreground text-sm">
            You&apos;re signed in as {viewer.user.email}.{" "}
            {invite.role === "EDITOR"
              ? "You'll be able to change the plan."
              : "You'll be able to see the plan, vote and comment, but not change it."}
          </p>
        </form>
      ) : (
        <div className="space-y-3">
          <GoogleSignIn next={`/invite/${encodeURIComponent(token)}`} />
          <p className="text-muted-foreground text-sm">
            Sign in to join. If Google blocks this inside a chat app, open the link in your
            phone&apos;s browser.
          </p>
        </div>
      )}
    </div>
  );
}
