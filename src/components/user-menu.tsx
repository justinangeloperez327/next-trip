import Link from "next/link";

import { signOut } from "@/app/auth-actions";
import { SignOutButton } from "@/components/sign-out-button";
import { getViewer } from "@/lib/access";

const LINK =
  "focus-visible:ring-sun/70 rounded-md px-2 py-1.5 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]";

/** The signed-in person in the header. Empty while the site has no accounts. */
export async function UserMenu() {
  const viewer = await getViewer();
  if (viewer.kind === "open") return null;
  if (viewer.kind === "signed-out") {
    return (
      <Link href="/sign-in" className={LINK}>
        Sign in
      </Link>
    );
  }
  return (
    <form action={signOut} className="flex min-w-0 items-center gap-1">
      <span className="max-w-40 truncate text-sm opacity-80 max-sm:sr-only">
        {viewer.user.name}
      </span>
      <SignOutButton className={LINK} />
    </form>
  );
}
