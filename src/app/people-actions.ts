"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { TripRole } from "@/generated/prisma/enums";
import { getTripAccess, getViewer, signInPath, tripDenied } from "@/lib/access";
import { addDays } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

const INVITE_DAYS = 14;

const roleSchema = z.enum(TripRole);
const idSchema = z.string().min(1).max(200);

/** Makes a new invite link for a role. The role's earlier link stops working. */
export async function createInviteLink(tripId: string, role: TripRole): Promise<string | null> {
  const denied = await tripDenied(tripId, "owner");
  if (denied) return denied;
  const parsed = roleSchema.safeParse(role);
  if (!parsed.success) return "Pick what this person can do.";
  // Without accounts nobody could join, and the trip is open to everyone.
  if ((await getViewer()).kind !== "user") return "Set up sign-in before inviting people.";

  const token = randomBytes(24).toString("base64url");
  const expiresAt = addDays(new Date(), INVITE_DAYS);
  await prisma.tripInvite.upsert({
    where: { tripId_role: { tripId, role: parsed.data } },
    update: { token, expiresAt },
    create: { token, expiresAt, tripId, role: parsed.data },
  });
  revalidatePath(`/trips/${tripId}`);
  return null;
}

export async function turnOffInviteLink(tripId: string, role: TripRole): Promise<string | null> {
  const denied = await tripDenied(tripId, "owner");
  if (denied) return denied;
  const parsed = roleSchema.safeParse(role);
  if (!parsed.success) return "That link no longer exists. Reload the page.";
  await prisma.tripInvite.deleteMany({ where: { tripId, role: parsed.data } });
  revalidatePath(`/trips/${tripId}`);
  return null;
}

export async function setMemberRole(
  tripId: string,
  userId: string,
  role: TripRole
): Promise<string | null> {
  const denied = await tripDenied(tripId, "owner");
  if (denied) return denied;
  const parsed = z.object({ userId: idSchema, role: roleSchema }).safeParse({ userId, role });
  if (!parsed.success) return "Pick what this person can do.";
  const { count } = await prisma.tripMember.updateMany({
    where: { tripId, userId: parsed.data.userId },
    data: { role: parsed.data.role },
  });
  if (count === 0) return "That person is no longer on this trip. Reload the page.";
  revalidatePath(`/trips/${tripId}`);
  return null;
}

/** Removes someone, and turns off the invite links so they can't rejoin with one. */
export async function removeMember(tripId: string, userId: string): Promise<string | null> {
  const denied = await tripDenied(tripId, "owner");
  if (denied) return denied;
  const parsed = idSchema.safeParse(userId);
  if (!parsed.success) return "That person is no longer on this trip. Reload the page.";
  await prisma.$transaction([
    prisma.tripMember.deleteMany({ where: { tripId, userId: parsed.data } }),
    prisma.tripInvite.deleteMany({ where: { tripId } }),
    prisma.tripItem.updateMany({
      where: { tripId, assigneeId: parsed.data },
      data: { assigneeId: null },
    }),
  ]);
  revalidatePath(`/trips/${tripId}`);
  return null;
}

export async function joinTrip(token: string) {
  const parsed = idSchema.safeParse(token);
  if (!parsed.success) redirect("/");
  const path = `/invite/${encodeURIComponent(parsed.data)}`;
  const viewer = await getViewer();
  if (viewer.kind === "open") redirect("/");
  if (viewer.kind === "signed-out") redirect(signInPath(path));

  const invite = await prisma.tripInvite.findUnique({ where: { token: parsed.data } });
  // The invite page explains a link that has run out or been turned off.
  if (!invite || invite.expiresAt < new Date()) redirect(path);

  if ((await getTripAccess(viewer, invite.tripId)) === null) {
    // An existing role stays as the owner set it.
    await prisma.tripMember.upsert({
      where: { tripId_userId: { tripId: invite.tripId, userId: viewer.user.id } },
      update: {},
      create: { tripId: invite.tripId, userId: viewer.user.id, role: invite.role },
    });
    revalidatePath("/");
    revalidatePath(`/trips/${invite.tripId}`);
  }
  redirect(`/trips/${invite.tripId}`);
}
