import { getAuth } from "@/lib/auth";

// Google sends people back to /api/auth/callback/google.
async function handler(request: Request) {
  const auth = getAuth();
  if (!auth) return new Response("Sign-in isn't set up.", { status: 404 });
  return auth.handler(request);
}

export { handler as GET, handler as POST };
