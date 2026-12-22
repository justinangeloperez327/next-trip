"use client";

import { useId, useState, useTransition } from "react";
import { Check, Copy, Link2, UserPlus, X } from "lucide-react";

import {
  createInviteLink,
  removeMember,
  setMemberRole,
  turnOffInviteLink,
} from "@/app/people-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TripRole } from "@/generated/prisma/enums";

type Person = {
  id: string;
  name: string;
  /** Only sent to the trip's owner. */
  email?: string;
  role: "OWNER" | TripRole;
};

export type InviteLink = { role: TripRole; url: string; expires: string };

const ROLE_LABEL: Record<Person["role"], string> = {
  OWNER: "Owner",
  EDITOR: "Can edit",
  VIEWER: "View only",
};

const SELECT = "border-input h-8 rounded-md border bg-transparent px-2 text-sm";

/** Who is on the trip. The owner can also invite, change roles and remove people. */
export function TripPeople({
  tripId,
  people,
  viewerId,
  invites,
}: {
  tripId: string;
  people: Person[];
  viewerId: string;
  /** Current links, for the owner only. */
  invites?: InviteLink[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelId = useId();
  const isOwner = invites !== undefined;

  function run(save: () => Promise<string | null>) {
    setError(null);
    startTransition(async () => {
      try {
        const message = await save();
        startTransition(() => setError(message));
      } catch {
        startTransition(() => setError("Couldn't save. Check your connection and try again."));
      }
    });
  }

  return (
    <section aria-label="People on this trip" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ul className="flex flex-wrap items-center gap-2">
          {people.map((p) => (
            <li
              key={p.id}
              className="bg-card flex items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-sm"
            >
              <span
                className="bg-ink flex size-6 items-center justify-center rounded-full text-xs font-semibold text-white"
                aria-hidden
              >
                {p.name.trim().charAt(0).toUpperCase() || "?"}
              </span>
              {p.id === viewerId ? "You" : p.name}
              {p.role === "OWNER" && p.id !== viewerId && (
                <span className="text-muted-foreground text-xs">owner</span>
              )}
            </li>
          ))}
        </ul>
        {isOwner && (
          <Button
            type="button"
            variant={open ? "secondary" : "outline"}
            size="sm"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(!open)}
          >
            {open ? <X aria-hidden /> : <UserPlus aria-hidden />}
            {open ? "Close" : "Invite people"}
          </Button>
        )}
      </div>

      {isOwner && open && (
        <div id={panelId} className="bg-card max-w-xl space-y-5 rounded-xl border p-4">
          <InviteForm tripId={tripId} invites={invites} pending={pending} run={run} />
          {people.length > 1 && (
            <ul className="divide-y border-t" aria-label="Roles">
              {people
                .filter((p) => p.role !== "OWNER")
                .map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 py-3">
                    <span className="min-w-40 flex-1 text-sm">
                      <span className="block font-medium">{p.name}</span>
                      <span className="text-muted-foreground block truncate">{p.email}</span>
                    </span>
                    <select
                      className={SELECT}
                      aria-label={`What ${p.name} can do`}
                      value={p.role}
                      disabled={pending}
                      onChange={(e) => {
                        const role = e.target.value as TripRole;
                        run(() => setMemberRole(tripId, p.id, role));
                      }}
                    >
                      <option value="EDITOR">{ROLE_LABEL.EDITOR}</option>
                      <option value="VIEWER">{ROLE_LABEL.VIEWER}</option>
                    </select>
                    <RemovePerson
                      name={p.name}
                      pending={pending}
                      onRemove={() => run(() => removeMember(tripId, p.id))}
                    />
                  </li>
                ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function InviteForm({
  tripId,
  invites,
  pending,
  run,
}: {
  tripId: string;
  invites: InviteLink[];
  pending: boolean;
  run: (save: () => Promise<string | null>) => void;
}) {
  const [role, setRole] = useState<TripRole>("EDITOR");
  const [copied, setCopied] = useState<string | null>(null);
  const id = useId();
  const link = invites.find((i) => i.role === role);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      // No clipboard access: select the link so it can be copied by hand.
      document.getElementById(`${id}-link`)?.focus();
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`${id}-role`}>People who join with this link</Label>
        <select
          id={`${id}-role`}
          className={`${SELECT} h-9 w-full`}
          value={role}
          onChange={(e) => setRole(e.target.value as TripRole)}
        >
          <option value="EDITOR">Can edit the plan, bookings and packing</option>
          <option value="VIEWER">Can view only</option>
        </select>
      </div>
      {link ? (
        <div className="space-y-2">
          <Label htmlFor={`${id}-link`}>Invite link</Label>
          <div className="flex gap-2">
            <Input
              id={`${id}-link`}
              readOnly
              value={link.url}
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button type="button" onClick={() => copy(link.url)}>
              {copied === link.url ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied === link.url ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="text-muted-foreground text-sm">
            Anyone who gets this link can join until {link.expires}.{" "}
            <button
              type="button"
              className="text-foreground font-medium underline underline-offset-4 disabled:opacity-50"
              disabled={pending}
              onClick={() => run(() => turnOffInviteLink(tripId, role))}
            >
              Turn off link
            </button>
          </p>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() => run(() => createInviteLink(tripId, role))}
        >
          <Link2 aria-hidden />
          Create invite link
        </Button>
      )}
    </div>
  );
}

function RemovePerson({
  name,
  pending,
  onRemove,
}: {
  name: string;
  pending: boolean;
  onRemove: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" disabled={pending}>
          Remove
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {name} from this trip?</AlertDialogTitle>
          <AlertDialogDescription>
            They won&apos;t be able to open the trip any more. This also turns off the trip&apos;s
            invite links, so create a new one to invite someone else.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep {name}</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            onClick={onRemove}
          >
            Remove {name}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
