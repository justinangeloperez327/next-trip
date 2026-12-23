"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarker = {
  lat: number;
  lng: number;
  label: string;
  /** Stop number shown in the pin. Omit for a plain dot. */
  number?: number;
  tone?: "stop" | "suggestion";
  /** Pin colour, usually the day's route colour. */
  color?: string;
};

export type MapLine = {
  /** Points as [lat, lng] pairs, in visiting order. */
  path: [number, number][];
  color: string;
};

const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * Leaflet map with OpenStreetMap tiles. Leaflet touches `window`, so it is
 * loaded in an effect and never runs on the server. In a hidden tab it waits
 * until it's shown: Leaflet can't fit its pins into a box with no size.
 */
export function TripMap({
  center,
  markers,
  lines = [],
  className,
  ariaLabel = "Map",
}: {
  center?: { lat: number; lng: number } | null;
  markers: MapMarker[];
  /** One for each day shown. */
  lines?: MapLine[];
  className?: string;
  ariaLabel?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const key = JSON.stringify({ center, markers, lines });

  useEffect(() => {
    let cancelled = false;
    let started = false;
    const draw = async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;

      mapRef.current?.remove();
      const map = L.map(el.current, { scrollWheelZoom: false });
      mapRef.current = map;
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);

      const bounds = L.latLngBounds([]);
      for (const { path, color } of lines) {
        if (path.length < 2) continue;
        // A white casing under the line keeps it legible on busy tiles.
        L.polyline(path, { color: "#fff", weight: 7, opacity: 0.9, interactive: false }).addTo(map);
        const line = L.polyline(path, { color, weight: 4, opacity: 0.95, interactive: false });
        bounds.extend(line.addTo(map).getBounds());
      }
      for (const m of markers) {
        const suggestion = m.tone === "suggestion";
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:flex;align-items:center;justify-content:center;width:${suggestion ? 14 : 26}px;height:${suggestion ? 14 : 26}px;border-radius:9999px;background:${suggestion ? "#f2b544" : (m.color ?? "#12324a")};color:#fff;font:700 12px/1 var(--font-schibsted),ui-sans-serif,system-ui;border:2px solid #fff;box-shadow:0 1px 3px rgb(0 0 0 / .35)">${m.number ?? ""}</span>`,
          iconSize: suggestion ? [14, 14] : [26, 26],
          iconAnchor: suggestion ? [7, 7] : [13, 13],
        });
        L.marker([m.lat, m.lng], { icon, title: m.label, alt: m.label })
          .bindPopup(escapeHtml(m.label))
          .addTo(map);
        bounds.extend([m.lat, m.lng]);
      }

      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
      } else if (center) {
        map.setView([center.lat, center.lng], 12);
      } else {
        map.setView([20, 0], 2);
      }
    };
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === 0) return;
      if (started) return mapRef.current?.invalidateSize();
      started = true;
      // With no signal Leaflet can't load. Showing the map again retries.
      draw().catch(() => (started = false));
    });
    if (el.current) observer.observe(el.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // `key` captures every prop that changes what is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div
      ref={el}
      role="region"
      aria-label={ariaLabel}
      className={className ?? "h-72 w-full overflow-hidden rounded-xl border"}
      style={{ zIndex: 0 }}
    />
  );
}
