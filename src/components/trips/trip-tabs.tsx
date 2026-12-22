"use client";

import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export type TripTab = {
  /** Also the tab's link: "day-3" opens with /trips/:id#day-3. */
  id: string;
  label: string;
  /** Days sit in their own row, under the rest. */
  isDay?: boolean;
  /** A dot in the day's pin colour, or an icon. */
  marker: ReactNode;
  /** Small text beside the label, such as the number of stops. */
  badge?: string;
  /** Second line of the tab. */
  detail?: string;
  /** Picks the selected colours: ink for the plan, sun for ideas. */
  tone?: "ink" | "sun";
  panel: ReactNode;
};

const HASH_EVENT = "trip-tab-change";

function subscribe(onChange: () => void) {
  const events = ["hashchange", "popstate", HASH_EVENT];
  for (const e of events) window.addEventListener(e, onChange);
  return () => {
    for (const e of events) window.removeEventListener(e, onChange);
  };
}

/**
 * The parts of a trip as tabs, one shown at a time: the overview, bookings and
 * so on in the first row, and the days in the second. The open tab lives in the URL's hash, so it survives a reload and can be linked to.
 * Every panel stays mounted, so a half-filled form is still there on return.
 */
export function TripTabs({
  tabs: unordered,
  defaultId,
}: {
  tabs: TripTab[];
  defaultId?: string;
}) {
  const tripTabs = unordered.filter((t) => !t.isDay);
  const dayTabs = unordered.filter((t) => t.isDay);
  // In the order they are shown, which the arrow keys follow.
  const tabs = [...tripTabs, ...dayTabs];

  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => ""
  );
  // No hash, or a day that has since been removed, opens the default tab.
  const active = tabs.some((t) => t.id === hash) ? hash : (defaultId ?? tabs[0]?.id);

  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const panelsRef = useRef<HTMLDivElement>(null);

  // Keep the open tab in view when its row scrolls (phones, long trips).
  // scrollIntoView would move the page as well.
  useEffect(() => {
    const tab = barRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const row = tab?.parentElement;
    if (!row) return;
    const b = row.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    row.scrollBy({
      left: t.left + t.width / 2 - (b.left + b.width / 2),
      top: t.top + t.height / 2 - (b.top + b.height / 2),
      behavior: "instant",
    });
  }, [active]);

  // The page streams in after the browser has looked for the link's target, so
  // bring the linked day into view here. Leaves a restored scroll alone.
  useEffect(() => {
    const bar = barRef.current;
    const linked = window.location.hash.slice(1);
    if (!bar || window.scrollY > 0) return;
    if (![...bar.querySelectorAll('[role="tab"]')].some((tab) => tab.id === linked)) return;
    // An absolute position, from the part that doesn't stick: the browser may be
    // part-way through its own smooth scroll to the link.
    const top = rootRef.current!.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: "instant" });
  }, []);

  function select(id: string) {
    // Replace, not push: Back should leave the trip, not replay every tab.
    window.history.replaceState(null, "", `#${id}`);
    window.dispatchEvent(new Event(HASH_EVENT));

    // Scrolled part-way down a day: start the next one from its top.
    const bar = barRef.current?.getBoundingClientRect();
    const panels = panelsRef.current?.getBoundingClientRect();
    if (bar && panels && panels.top < bar.bottom) {
      window.scrollBy({ top: panels.top - bar.bottom - 16, behavior: "instant" });
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    const index = tabs.findIndex((t) => t.id === active);
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(tabs[next].id);
    // Not getElementById: Next keeps the last trip's page mounted but hidden,
    // and its tabs have the same ids.
    barRef.current
      ?.querySelectorAll<HTMLElement>('[role="tab"]')
      [next]?.focus({ preventScroll: true });
  }

  const tabButton = (tab: TripTab, className: string) => {
    const selected = tab.id === active;
    const quiet = selected ? "opacity-80" : "text-muted-foreground";
    return (
      // The link target is the tab, not its panel: a hidden panel can't be
      // scrolled to when a link opens the page.
      <button
        key={tab.id}
        id={tab.id}
        type="button"
        role="tab"
        aria-selected={selected}
        aria-controls={`${tab.id}-panel`}
        tabIndex={selected ? 0 : -1}
        onClick={() => select(tab.id)}
        className={cn(
          "focus-visible:ring-ring/50 flex min-w-0 shrink-0 scroll-mt-16 flex-col justify-center rounded-lg border py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-[3px]",
          !selected && "bg-card hover:bg-muted",
          selected && "border-ink shadow-sm",
          selected && (tab.tone === "sun" ? "bg-sun text-ink" : "bg-ink text-white"),
          className
        )}
      >
        <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
          {/* On phones the first row is words only, so it fits without swiping. */}
          <span className={cn("contents", !tab.isDay && "max-sm:hidden")}>{tab.marker}</span>
          {tab.label}
          {tab.badge && <span className={cn("text-xs font-normal", quiet)}>{tab.badge}</span>}
        </span>
        {tab.detail && (
          <span
            className={cn("max-w-36 truncate text-xs sm:max-w-full", quiet, !tab.isDay && "max-sm:hidden")}
          >
            {tab.detail}
          </span>
        )}
      </button>
    );
  };

  return (
    <div ref={rootRef}>
      <div className="bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-20 -mx-4 border-b px-4 py-2 backdrop-blur print:hidden">
        <div
          ref={barRef}
          role="tablist"
          aria-label="Parts of this trip"
          onKeyDown={onKeyDown}
          className="space-y-2"
        >
          <div role="none" className="flex gap-1.5 overflow-x-auto p-0.5 [scrollbar-width:none] sm:gap-2">
            {tripTabs.map((tab) => tabButton(tab, "px-2.5 sm:min-w-33 sm:px-3"))}
          </div>
          {/* One row to swipe on phones. From sm up, one row for up to nine days,
              and more rows for a longer trip. */}
          <div
            role="none"
            style={{ "--days": Math.min(Math.max(dayTabs.length, 6), 9) } as CSSProperties}
            className="flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:thin] sm:grid sm:max-h-[40vh] sm:grid-cols-[repeat(auto-fill,minmax(max(5.25rem,calc((100%_-_(var(--days)_-_1)*0.5rem)/var(--days))),1fr))] sm:overflow-x-hidden sm:overflow-y-auto"
          >
            {dayTabs.map((tab) => tabButton(tab, dayTabs.length > 6 ? "px-3 sm:px-2" : "px-3"))}
          </div>
        </div>
      </div>

      {/* At least a screen tall, so a short day doesn't make the page jump. */}
      <div ref={panelsRef} className="mt-4 min-h-[calc(100dvh-5rem)] print:space-y-6">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            id={`${tab.id}-panel`}
            role="tabpanel"
            aria-labelledby={tab.id}
            className={cn(tab.id !== active && "hidden print:block")}
          >
            {tab.panel}
          </div>
        ))}
      </div>
    </div>
  );
}
