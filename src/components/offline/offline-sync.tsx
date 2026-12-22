"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { SAVED_EVENT, updateCopy } from "@/lib/offline";

/** Keeps the copy of the person's trips on this device up to date. Shows nothing. */
export function OfflineSync() {
  const pathname = usePathname();

  useEffect(() => {
    void updateCopy();
  }, [pathname]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Waits a moment, so ticking off a list doesn't send a request per tick.
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(updateCopy, 1500);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") soon();
    };
    window.addEventListener(SAVED_EVENT, soon);
    window.addEventListener("online", soon);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(SAVED_EVENT, soon);
      window.removeEventListener("online", soon);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => registration.active?.postMessage("refresh"))
      .catch((err) => console.warn("[offline]", err));
  }, []);

  return null;
}
