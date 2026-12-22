import { connection } from "next/server";

import { authConfig, missingAuthSettings } from "@/lib/auth";

/** Whether sign-in is on, and the names of any settings it still needs. */
export async function GET() {
  // Read the settings when asked, not when the site is built.
  await connection();
  return Response.json(
    { signIn: authConfig() ? "on" : "off", missing: missingAuthSettings() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
