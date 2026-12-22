"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, MapPin } from "lucide-react";

import { Input } from "@/components/ui/input";
import type { PlaceResult } from "@/lib/geo/types";

/**
 * Location field with place search (Photon, Nominatim fallback). Picking a
 * result fills the text and the hidden latitude/longitude fields, which put
 * the stop on the day's map. Free text still works; it just has no pin.
 */
export function PlaceSearchInput({
  id,
  near,
  defaultValue,
  defaultLat,
  defaultLng,
}: {
  id: string;
  near?: { lat: number; lng: number } | null;
  defaultValue?: string;
  defaultLat?: string;
  defaultLng?: string;
}) {
  const listId = useId();
  const [text, setText] = useState(defaultValue ?? "");
  const [coords, setCoords] = useState({ lat: defaultLat ?? "", lng: defaultLng ?? "" });
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What the person typed. Stays null for a saved or picked place, so opening
  // an edit form doesn't start a search.
  const [query, setQuery] = useState<string | null>(null);

  useEffect(() => {
    const q = query?.trim() ?? "";
    if (q.length < 3) return;
    const controller = new AbortController();
    // Debounced: the free services ask clients not to send a request per keystroke.
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q });
        if (near) {
          params.set("lat", String(near.lat));
          params.set("lng", String(near.lng));
        }
        const res = await fetch(`/api/places?${params}`, { signal: controller.signal });
        const data = (await res.json()) as { results: PlaceResult[]; error?: string };
        setResults(data.results);
        setError(data.error ?? null);
        setOpen(true);
        setActive(-1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError("Place search is unavailable right now.");
      } finally {
        setLoading(false);
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, near]);

  function pick(place: PlaceResult) {
    setQuery(null);
    setText(place.label);
    setCoords({ lat: String(place.lat), lng: String(place.lng) });
    setOpen(false);
    setResults([]);
  }

  const searchable = text.trim().length >= 3;
  const showList = open && searchable && results.length > 0;

  return (
    <div className="relative">
      <Input
        id={id}
        name="location"
        value={text}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder="Search a place or type an address"
        onChange={(e) => {
          setText(e.target.value);
          setQuery(e.target.value);
          setCoords({ lat: "", lng: "" });
        }}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      <input type="hidden" name="latitude" value={coords.lat} />
      <input type="hidden" name="longitude" value={coords.lng} />
      <span className="text-muted-foreground pointer-events-none absolute top-2.5 right-2.5">
        {loading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : coords.lat ? (
          <MapPin className="size-4 text-ink" aria-label="On the map" />
        ) : null}
      </span>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="bg-popover text-popover-foreground absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border p-1 shadow-md"
        >
          {results.map((r, i) => (
            <li
              key={r.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer rounded-sm px-2 py-1.5 text-sm ${i === active ? "bg-accent" : "hover:bg-accent"}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
            >
              <span className="font-medium">{r.name}</span>
              {r.context && <span className="text-muted-foreground block text-xs">{r.context}</span>}
            </li>
          ))}
        </ul>
      )}
      {defaultLat && !coords.lat && text.trim() !== "" && !showList && (
        <p className="text-muted-foreground mt-1 text-xs">
          Pick a place from the search to keep this stop on the map.
        </p>
      )}
      {error && searchable && <p className="text-muted-foreground mt-1 text-xs">{error}</p>}
    </div>
  );
}
