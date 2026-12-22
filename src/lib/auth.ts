import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

import { prisma } from "@/lib/prisma";

const DAY_SECONDS = 24 * 60 * 60;

export type AuthConfig = {
  googleClientId: string;
  googleClientSecret: string;
  secret: string;
  /** Owns every trip that has no owner of its own. Lowercase. */
  ownerEmail: string;
  /** The site's address without a trailing slash, for links and Google's redirect. */
  baseUrl: string;
};

/** Sign-in settings, or null until every one of them is set. */
export function authConfig(): AuthConfig | null {
  const env = process.env;
  const googleClientId = env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const secret = env.BETTER_AUTH_SECRET?.trim();
  const ownerEmail = env.OWNER_EMAIL?.trim().toLowerCase();
  const baseUrl = (
    env.BETTER_AUTH_URL?.trim() ||
    // Set by Vercel: the production domain, without https://.
    (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  )?.replace(/\/+$/, "");
  if (!googleClientId || !googleClientSecret || !secret || !ownerEmail || !baseUrl) return null;
  return { googleClientId, googleClientSecret, secret, ownerEmail, baseUrl };
}

/** Names of the sign-in settings that still have no value. Never their values. */
export function missingAuthSettings(): string[] {
  const names = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "OWNER_EMAIL"];
  if (!process.env.VERCEL_PROJECT_PRODUCTION_URL) names.push("BETTER_AUTH_URL");
  return names.filter((name) => !process.env[name]?.trim());
}

function createAuth(config: AuthConfig) {
  return betterAuth({
    appName: "Next Trip",
    baseURL: config.baseUrl,
    secret: config.secret,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    socialProviders: {
      google: {
        clientId: config.googleClientId,
        clientSecret: config.googleClientSecret,
        prompt: "select_account",
      },
    },
    account: { encryptOAuthTokens: true },
    databaseHooks: {
      // An address Google hasn't verified could belong to someone else.
      user: { create: { before: async (user) => (user.emailVerified ? undefined : false) } },
    },
    // Long enough to stay signed in from planning a trip to taking it.
    session: { expiresIn: 90 * DAY_SECONDS, updateAge: DAY_SECONDS },
    onAPIError: { errorURL: `${config.baseUrl}/sign-in` },
    // Must stay last: it copies cookies onto server action responses.
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** The sign-in server, or null while sign-in isn't set up. */
export function getAuth() {
  const config = authConfig();
  if (!config) return null;
  return (auth ??= createAuth(config));
}
