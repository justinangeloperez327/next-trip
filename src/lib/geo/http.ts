import "server-only";

// Shared HTTP helper for the free OpenStreetMap-based services.
// Nominatim, Overpass and the Wikimedia APIs ask for an identifying
// User-Agent, so set OSM_CONTACT to an email or URL in production.

export const USER_AGENT = `NextTrip/0.1 (${process.env.OSM_CONTACT || "self-hosted"})`;

export class UpstreamError extends Error {
  constructor(
    public service: string,
    public status: number,
    message?: string
  ) {
    super(message ?? `${service} responded with ${status}`);
  }
}

export async function fetchJson<T>(
  service: string,
  url: string | URL,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 10_000, headers, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new UpstreamError(service, res.status);
  return (await res.json()) as T;
}

/** Runs `primary`, and `fallback` if it throws. Logs the first failure. */
export async function withFallback<T>(
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
  label: string
): Promise<T> {
  try {
    return await primary();
  } catch (err) {
    console.warn(`[${label}] primary failed, using fallback:`, (err as Error).message);
    return fallback();
  }
}
