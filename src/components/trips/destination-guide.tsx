import { ExternalLink } from "lucide-react";

import { getDestinationGuide } from "@/lib/geo/wiki";

/** Wikivoyage intro for the trip destination. Renders nothing if there is none. */
export async function DestinationGuide({ destination }: { destination: string }) {
  let guide = null;
  let failed = false;
  try {
    guide = await getDestinationGuide(destination);
  } catch (err) {
    failed = true;
    console.warn("[wikivoyage]", (err as Error).message);
  }
  if (!guide) {
    return (
      <div className="text-muted-foreground flex items-center rounded-xl border p-4 text-sm">
        {failed
          ? "The Wikivoyage guide is unavailable right now."
          : `No travel guide found for ${destination}.`}
      </div>
    );
  }
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border">
      {guide.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={guide.imageUrl} alt="" className="bg-muted h-28 w-full object-cover" />
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="font-medium">About {guide.title}</h2>
        <p className="text-muted-foreground line-clamp-5 text-sm">{guide.extract}</p>
        <a
          href={guide.url}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground mt-auto inline-flex items-center gap-1 text-xs underline"
        >
          Read the Wikivoyage guide (CC BY-SA)
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>
    </article>
  );
}
