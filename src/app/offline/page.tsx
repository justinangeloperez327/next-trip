import type { Metadata } from "next";

import { OfflineView } from "@/components/offline/offline-view";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/**
 * Shown by public/sw.js at any address that can't be reached. It holds no trips
 * itself: the browser fills it from the copy on the device.
 */
export default function OfflinePage() {
  return <OfflineView />;
}
