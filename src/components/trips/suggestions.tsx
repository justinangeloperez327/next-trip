import { ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getSuggestions } from "@/lib/geo/suggestions";
import type { LatLng, Suggestion } from "@/lib/geo/types";
import { AddSuggestionForm } from "./add-suggestion-form";

type DayOption = { id: string; label: string };

export async function Suggestions({
  tripId,
  center,
  destination,
  days,
}: {
  tripId: string;
  center: LatLng | null;
  destination: string;
  days: DayOption[];
}) {
  if (!center) {
    return (
      <p className="text-muted-foreground text-sm">
        We couldn&apos;t find &ldquo;{destination}&rdquo; on the map, so there are no suggestions yet.
      </p>
    );
  }
  const set = await getSuggestions(center);
  if (!set) {
    return (
      <p className="text-muted-foreground text-sm">
        Suggestions are unavailable right now. The free map services may be busy, so try again
        in a few minutes.
      </p>
    );
  }
  if (set.see.length === 0 && set.eat.length === 0) {
    return <p className="text-muted-foreground text-sm">No suggestions found near {destination}.</p>;
  }

  return (
    <div className="space-y-6">
      {set.see.length > 0 && (
        <SuggestionGrid title="Things to see" items={set.see} tripId={tripId} days={days} />
      )}
      {set.eat.length > 0 && (
        <SuggestionGrid title="Places to eat" items={set.eat} tripId={tripId} days={days} />
      )}
      <p className="text-muted-foreground text-xs">
        Places from{" "}
        {set.provider === "opentripmap" ? (
          <a className="underline" href="https://opentripmap.com">OpenTripMap</a>
        ) : (
          <a className="underline" href="https://www.openstreetmap.org/copyright">
            OpenStreetMap contributors
          </a>
        )}
        . Descriptions and photos from Wikipedia and Wikimedia Commons.
      </p>
    </div>
  );
}

function SuggestionGrid({
  title,
  items,
  tripId,
  days,
}: {
  title: string;
  items: Suggestion[];
  tripId: string;
  days: DayOption[];
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((s) => (
          <li key={s.id} className="flex flex-col overflow-hidden rounded-xl border">
            {s.imageUrl && (
              // Remote Wikimedia thumbnails; next/image would need every host allow-listed.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.imageUrl}
                alt=""
                loading="lazy"
                className="bg-muted h-36 w-full object-cover"
              />
            )}
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{s.name}</span>
                <Badge variant="secondary" className="shrink-0">
                  {s.kind}
                </Badge>
              </div>
              {s.description && (
                <p className="text-muted-foreground line-clamp-3 text-sm">{s.description}</p>
              )}
              <div className="mt-auto space-y-2 pt-1">
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground inline-flex items-center gap-1 text-xs underline"
                  >
                    Learn more
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                )}
                <AddSuggestionForm tripId={tripId} suggestion={s} days={days} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
