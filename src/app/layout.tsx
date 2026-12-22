import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Schibsted_Grotesk } from "next/font/google";
import { Plane } from "lucide-react";

import { OfflineSync } from "@/components/offline/offline-sync";
import { UserMenu } from "@/components/user-menu";
import "./globals.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Next Trip", template: "%s · Next Trip" },
  description: "Plan day-by-day itineraries for your next trip.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${schibsted.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="bg-ink text-primary-foreground">
          <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between gap-4 px-4">
            <Link
              href="/"
              className="focus-visible:ring-sun/70 flex items-center gap-2.5 rounded-md text-lg font-bold tracking-tight outline-none focus-visible:ring-[3px]"
            >
              <span className="bg-sun text-ink flex size-7 items-center justify-center rounded-full">
                <Plane className="size-4 -rotate-45" aria-hidden />
              </span>
              Next Trip
            </Link>
            {/* The offline page can't know who is signed in, so it hides this. */}
            <div className="in-[body:has([data-offline])]:hidden">
              <Suspense>
                <UserMenu />
              </Suspense>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
          {children}
        </main>
        <Suspense>
          <OfflineSync />
        </Suspense>
      </body>
    </html>
  );
}
