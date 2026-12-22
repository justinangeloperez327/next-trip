import "server-only";

import type { Viewer } from "@/lib/access";
import { formatDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export type StopFeedback = {
  /** Names of the people who voted each way. */
  up: string[];
  down: string[];
  /** This person's own vote. */
  mine: boolean | null;
  comments: { id: string; name: string; text: string; date: string; canDelete: boolean }[];
};

/** Votes and comments by stop id. Null while the site has no accounts. */
export async function tripFeedback(
  tripId: string,
  viewer: Viewer,
  isOwner: boolean
): Promise<Record<string, StopFeedback> | null> {
  if (viewer.kind !== "user") return null;
  const me = viewer.user.id;
  const user = { select: { name: true } } as const;
  const [votes, comments] = await Promise.all([
    prisma.stopVote.findMany({ where: { tripId }, include: { user }, orderBy: { userId: "asc" } }),
    prisma.stopComment.findMany({
      where: { tripId },
      include: { user },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const byStop: Record<string, StopFeedback> = {};
  const stop = (id: string) => (byStop[id] ??= { up: [], down: [], mine: null, comments: [] });
  for (const v of votes) {
    const entry = stop(v.activityId);
    (v.up ? entry.up : entry.down).push(v.userId === me ? "You" : v.user.name);
    if (v.userId === me) entry.mine = v.up;
  }
  for (const c of comments) {
    stop(c.activityId).comments.push({
      id: c.id,
      name: c.userId === me ? "You" : c.user.name,
      text: c.text,
      date: formatDate(c.createdAt),
      canDelete: isOwner || c.userId === me,
    });
  }
  return byStop;
}
