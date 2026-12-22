"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormState } from "@/app/actions";
import { getTripAccess, getViewer, tripDenied } from "@/lib/access";
import { prisma } from "@/lib/prisma";

// Votes and comments don't change the plan, so everyone on a trip can add them,
// people with view-only access included.

const id = z.string().min(1).max(200);
const commentSchema = z.string().trim().min(1, "Write a comment first.").max(1000, "Keep this under 1,000 characters.");

/** The signed-in person's id once they may give feedback on this stop, or why not. */
async function checkStop(
  tripId: string,
  activityId: string
): Promise<{ error: string } | { userId: string }> {
  const denied = await tripDenied(tripId, "viewer");
  if (denied) return { error: denied };
  const viewer = await getViewer();
  if (viewer.kind !== "user") return { error: "Sign in to vote or comment." };
  const stop = await prisma.activity.findFirst({
    where: { id: id.safeParse(activityId).data ?? "", day: { tripId } },
    select: { id: true },
  });
  if (!stop) return { error: "That stop no longer exists. Reload the page." };
  return { userId: viewer.user.id };
}

function revalidate(tripId: string) {
  revalidatePath(`/trips/${tripId}`);
  revalidatePath("/trips/[id]/days/[dayNumber]", "page");
}

/** Votes for or against a stop, or takes the vote back with null. */
export async function voteOnStop(
  tripId: string,
  activityId: string,
  up: boolean | null
): Promise<string | null> {
  const check = await checkStop(tripId, activityId);
  if ("error" in check) return check.error;
  const key = { activityId, userId: check.userId };
  if (up === null) {
    await prisma.stopVote.deleteMany({ where: key });
  } else {
    await prisma.stopVote.upsert({
      where: { activityId_userId: key },
      update: { up: up === true },
      create: { ...key, tripId, up: up === true },
    });
  }
  revalidate(tripId);
  return null;
}

export async function addComment(
  tripId: string,
  activityId: string,
  formData: FormData
): Promise<FormState> {
  const check = await checkStop(tripId, activityId);
  if ("error" in check) return { error: check.error };
  const parsed = commentSchema.safeParse(formData.get("text"));
  if (!parsed.success) return { fieldErrors: { text: z.flattenError(parsed.error).formErrors } };
  await prisma.stopComment.create({
    data: { activityId, tripId, userId: check.userId, text: parsed.data },
  });
  revalidate(tripId);
  return { savedAt: Date.now() };
}

/** Deletes a comment: people can delete their own, the trip's owner any. */
export async function deleteComment(tripId: string, commentId: string): Promise<string | null> {
  const viewer = await getViewer();
  const denied = await tripDenied(tripId, "viewer");
  if (denied) return denied;
  if (viewer.kind !== "user") return "Sign in to delete a comment.";
  const isOwner = (await getTripAccess(viewer, tripId)) === "owner";
  const { count } = await prisma.stopComment.deleteMany({
    where: {
      id: id.safeParse(commentId).data ?? "",
      tripId,
      ...(isOwner ? {} : { userId: viewer.user.id }),
    },
  });
  if (count === 0) return "That comment is already gone. Reload the page.";
  revalidate(tripId);
  return null;
}
