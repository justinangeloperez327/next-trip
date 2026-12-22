// Shows the saved copy of a trip when a page can't be reached.
//
// This worker only stores the empty /offline page and its scripts, styles and
// fonts. The trips themselves are stored by src/lib/offline.ts, which also
// deletes them, and are drawn into that page in the browser.

const SHELL = "next-trip-shell";
const OFFLINE_PAGE = "/offline";
// Weak signal can leave a page hanging for minutes.
const PAGE_TIMEOUT_MS = 10_000;

const ASSET = /\/_next\/static\/[^"'\\\s)<>]+/g;

async function saveShell() {
  // Without cookies, so nothing about the signed-in person ends up in it.
  const page = await fetch(OFFLINE_PAGE, { credentials: "omit", cache: "no-store" });
  if (!page.ok || page.redirected) return;
  const html = await page.clone().text();
  const cache = await caches.open(SHELL);

  const wanted = new Set();
  const save = async (url) => {
    if (wanted.has(url)) return;
    wanted.add(url);
    let res = await cache.match(url);
    if (!res) {
      res = await fetch(url);
      if (!res.ok) throw new Error(`${url} responded with ${res.status}`);
      await cache.put(url, res.clone());
    }
    if (!new URL(url).pathname.endsWith(".css")) return;
    // Fonts, which the styles name relative to themselves.
    const css = await res.text();
    const files = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => new URL(m[1], url));
    await Promise.all(
      files.filter((f) => f.pathname.startsWith("/_next/static/")).map((f) => save(f.href))
    );
  };
  const assets = html.match(ASSET) ?? [];
  await Promise.all(assets.map((path) => save(new URL(path, self.location.origin).href)));

  // The page goes in last, so it never points at files that aren't saved yet.
  await cache.put(OFFLINE_PAGE, page);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname !== OFFLINE_PAGE && !wanted.has(request.url)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(saveShell());
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Each page load asks for this, so the saved page follows new releases.
self.addEventListener("message", (event) => {
  if (event.data === "refresh") event.waitUntil(saveShell().catch(() => {}));
});

async function openPage(request) {
  const offlinePage = () => caches.match(OFFLINE_PAGE, { cacheName: SHELL });
  let timer;
  const tooSlow = new Promise((resolve) => {
    timer = setTimeout(async () => {
      const page = await offlinePage();
      if (page) resolve(page);
    }, PAGE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([fetch(request), tooSlow]);
  } catch (err) {
    const page = await offlinePage();
    if (page) return page;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // Sign-in goes through /api and must always reach the server.
    if (!url.pathname.startsWith("/api/")) event.respondWith(openPage(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request, { cacheName: SHELL }).then((saved) => saved ?? fetch(request))
    );
  }
});
