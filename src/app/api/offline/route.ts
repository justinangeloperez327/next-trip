import { getViewer, visibleTrips } from "@/lib/access";
import type { OfflineCopy } from "@/lib/offline";
import { prisma } from "@/lib/prisma";

const headers = { "Cache-Control": "private, no-store" };

/**
 * Every trip this person can open, for the view-only copy on their device. The
 * copy is replaced as a whole, so a trip they lose access to drops out of it.
 * 401 tells the device to delete its copy.
 */
export async function GET() {
  const viewer = await getViewer();
  if (viewer.kind === "signed-out") {
    return Response.json({ error: "Signed out." }, { status: 401, headers });
  }
  const trips = await prisma.trip.findMany({
    where: visibleTrips(viewer),
    orderBy: { startDate: "asc" },
    select: {
      id: true,
      title: true,
      destination: true,
      startDate: true,
      endDate: true,
      notes: true,
      items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      days: {
        orderBy: { dayNumber: "asc" },
        include: { activities: { orderBy: [{ time: "asc" }, { position: "asc" }] } },
      },
    },
  });
  return Response.json({ savedAt: new Date(), trips } satisfies OfflineCopy, { headers });
}
