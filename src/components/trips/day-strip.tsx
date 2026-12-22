"use client";

import { useEffect, useRef, useState } from "react";
import { ListChecks, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export type DayStripItem = {
  anchor: string;
  label: string;
  title: string | null;
  count: number;
  /** The day's pin colour on the trip map. */
  color: string;
};

/**
 * Sticky jump bar for the trip page: one chip per day, then "Bookings" and
 * "Places to visit".
 * Highlights the section in view and keeps that chip scrolled into view.
 */
export function DayStrip({
  items,
  bookings,
  placesAnchor,
}: {
  items: DayStripItem[];
  bookings: { anchor: string; done: number; total: number };
  placesAnchor: string;
}) {
  const bookingsAnchor = bookings.anchor;
  const [active, setActive] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  // While a jump scrolls the page, keep the clicked chip lit. Days near the
  // bottom can't scroll under the bar, so the scroll position alone would
  // light the wrong one.
  const jumping = useRef(false);

  useEffect(() => {
    const ids = [...items.map((i) => i.anchor), bookingsAnchor, placesAnchor];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el != null);
    if (sections.length === 0) return;

    const onScroll = () => {
      if (jumping.current) return;
      // The last section whose top has passed just under the sticky bar.
      const offset = (navRef.current?.offsetHeight ?? 0) + 64;
      let current: string | null = null;
      for (const s of sections) {
        if (s.getBoundingClientRect().top - offset <= 0) current = s.id;
      }
      setActive(current);
    };
    const onScrollEnd = () => {
      jumping.current = false;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onScrollEnd);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onScrollEnd);
    };
  }, [items, bookingsAnchor, placesAnchor]);

  useEffect(() => {
    if (!active) return;
    navRef.current
      ?.querySelector<HTMLElement>(`[data-anchor="${active}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  const jumpTo = (anchor: string) => {
    jumping.current = true;
    setActive(anchor);
    // Fallback for browsers without `scrollend`, or when the page can't move.
    setTimeout(() => (jumping.current = false), 1200);
  };

  const chip = (isActive: boolean) =>
    cn(
      "flex shrink-0 flex-col rounded-lg border px-3 py-1.5 text-left text-sm transition-colors",
      isActive ? "bg-ink border-ink text-white shadow-sm" : "bg-card hover:bg-muted"
    );

  return (
    <nav
      ref={navRef}
      aria-label="Jump to a day"
      className="bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-20 -mx-4 border-b px-4 py-2 backdrop-blur"
    >
      <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {items.map((item) => (
          <li key={item.anchor}>
            <a
              href={`#${item.anchor}`}
              data-anchor={item.anchor}
              onClick={() => jumpTo(item.anchor)}
              aria-current={active === item.anchor ? "location" : undefined}
              className={chip(active === item.anchor)}
            >
              <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
                {/* Matches this day's pins on the trip map. */}
                <span
                  className={cn("size-2 rounded-full", active === item.anchor && "ring-2 ring-white")}
                  style={{ backgroundColor: item.color }}
                  aria-hidden
                />
                {item.label}
                <span
                  className={cn(
                    "ml-1.5 text-xs font-normal",
                    active === item.anchor ? "opacity-80" : "text-muted-foreground"
                  )}
                >
                  {item.count === 0 ? "empty" : item.count}
                </span>
              </span>
              <span
                className={cn(
                  "max-w-36 truncate text-xs",
                  active === item.anchor ? "opacity-80" : "text-muted-foreground"
                )}
              >
                {item.title ?? "Untitled"}
              </span>
            </a>
          </li>
        ))}
        <li>
          <a
            href={`#${bookingsAnchor}`}
            data-anchor={bookingsAnchor}
            onClick={() => jumpTo(bookingsAnchor)}
            aria-current={active === bookingsAnchor ? "location" : undefined}
            className={cn(chip(active === bookingsAnchor), "h-full")}
          >
            <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
              <ListChecks className="size-3.5" aria-hidden />
              Bookings
            </span>
            <span
              className={cn(
                "text-xs whitespace-nowrap",
                active === bookingsAnchor ? "opacity-80" : "text-muted-foreground"
              )}
            >
              {bookings.total === 0 ? "None yet" : `${bookings.done} of ${bookings.total} booked`}
            </span>
          </a>
        </li>
        <li>
          <a
            href={`#${placesAnchor}`}
            data-anchor={placesAnchor}
            onClick={() => jumpTo(placesAnchor)}
            aria-current={active === placesAnchor ? "location" : undefined}
            className={cn(
              chip(active === placesAnchor),
              active === placesAnchor && "bg-sun text-ink",
              "h-full justify-center"
            )}
          >
            <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
              <Sparkles className="size-3.5 text-[#B66A0C]" aria-hidden />
              Places to visit
            </span>
          </a>
        </li>
      </ul>
    </nav>
  );
}
