"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { safeNextPath } from "@/lib/access";
import { getAuth } from "@/lib/auth";

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const failed = `/sign-in?error=unavailable&next=${encodeURIComponent(next)}`;
  const auth = getAuth();
  if (!auth) redirect(failed);
  let url: string | undefined;
  try {
    const result = await auth.api.signInSocial({
      headers: await headers(),
      body: {
        provider: "google",
        callbackURL: next,
        errorCallbackURL: `/sign-in?next=${encodeURIComponent(next)}`,
      },
    });
    url = result.url;
  } catch (err) {
    console.error("[signInWithGoogle]", err);
  }
  redirect(url ?? failed);
}

export async function signOut() {
  await getAuth()?.api.signOut({ headers: await headers() });
  revalidatePath("/", "layout");
  redirect("/");
}
