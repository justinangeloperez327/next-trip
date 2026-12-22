"use client";

import { deleteCopyOnSignOut } from "@/lib/offline";

/** Submits the sign-out form it sits in, and clears the trips saved on this device. */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <button type="submit" className={className} onClick={() => void deleteCopyOnSignOut()}>
      Sign out
    </button>
  );
}
