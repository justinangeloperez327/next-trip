import "server-only";
import { cacheLife } from "next/cache";

import { fetchJson, UpstreamError } from "./http";
import type { Suggestion } from "./types";

// Descriptions and photos from Wikivoyage, Wikipedia, Wikidata and
// Wikimedia Commons. All free and keyless; they only ask for a User-Agent.

export type DestinationGuide = {
  title: string;
  extract: string;
  imageUrl?: string;
  url: string;
};

type RestSummary = {
  type: string;
  title: string;
  extract: string;
  thumbnail?: { source: string };
  content_urls?: { desktop?: { page?: string } };
};

/** Short Wikivoyage intro for a destination, trying "Tbilisi, Georgia" then "Tbilisi". */
export async function getDestinationGuide(destination: string): Promise<DestinationGuide | null> {
  "use cache";
  cacheLife("weeks");
  const candidates = [destination, destination.split(",")[0]]
    .map((t) => t.trim())
    .filter((t, i, all) => t && all.indexOf(t) === i);

  for (const title of candidates) {
    try {
      const data = await fetchJson<RestSummary>(
        "Wikivoyage",
        `https://en.wikivoyage.org/api/rest_v1/page/summary/${encodeURIComponent(title.replaceAll(" ", "_"))}?redirect=true`,
        { timeoutMs: 6000 }
      );
      if (data.type === "disambiguation" || !data.extract) continue;
      return {
        title: data.title,
        extract: data.extract,
        imageUrl: data.thumbnail?.source,
        url:
          data.content_urls?.desktop?.page ??
          `https://en.wikivoyage.org/wiki/${encodeURIComponent(data.title)}`,
      };
    } catch (err) {
      if (err instanceof UpstreamError && err.status === 404) continue;
      throw err;
    }
  }
  return null;
}

type WikidataEntities = {
  entities: Record<
    string,
    {
      sitelinks?: Record<string, { title: string }>;
      claims?: { P18?: { mainsnak: { datavalue?: { value: string } } }[] };
    }
  >;
};

type WikipediaQuery = {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages: { title: string; missing?: boolean; extract?: string; thumbnail?: { source: string } }[];
  };
};

type CommonsQuery = {
  query?: {
    normalized?: { from: string; to: string }[];
    pages: { title: string; imageinfo?: { thumburl?: string; url: string }[] }[];
  };
};

const chunk = <T,>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, i * size + size)
  );

function splitWikipediaTag(tag: string): { lang: string; title: string } {
  const match = /^([a-z-]{2,12}):(.+)$/.exec(tag);
  return match ? { lang: match[1], title: match[2] } : { lang: "en", title: tag };
}

/**
 * Adds a short description and a photo to each suggestion that has a
 * Wikipedia or Wikidata link. Failures leave the suggestion as it was.
 */
export async function enrichWithWikimedia(items: Suggestion[]): Promise<Suggestion[]> {
  const out = items.map((s) => ({ ...s }));

  // 1. Wikidata: English article titles and P18 (image) for linked items.
  const qids = [...new Set(out.map((s) => s.wikidata).filter((q): q is string => !!q))];
  const entities: WikidataEntities["entities"] = {};
  await Promise.all(
    chunk(qids, 50).map(async (ids) => {
      try {
        const url = new URL("https://www.wikidata.org/w/api.php");
        url.search = new URLSearchParams({
          action: "wbgetentities",
          format: "json",
          ids: ids.join("|"),
          props: "sitelinks|claims",
          sitefilter: "enwiki",
        }).toString();
        const data = await fetchJson<WikidataEntities>("Wikidata", url);
        Object.assign(entities, data.entities);
      } catch (err) {
        console.warn("[wikidata]", (err as Error).message);
      }
    })
  );
  for (const s of out) {
    const entity = s.wikidata ? entities[s.wikidata] : undefined;
    const enTitle = entity?.sitelinks?.enwiki?.title;
    if (enTitle) s.wikipedia = `en:${enTitle}`;
  }

  // 2. Wikipedia: intro sentences and lead image (served from Commons).
  const byLang = new Map<string, Suggestion[]>();
  for (const s of out) {
    if (!s.wikipedia) continue;
    const { lang } = splitWikipediaTag(s.wikipedia);
    byLang.set(lang, [...(byLang.get(lang) ?? []), s]);
  }
  await Promise.all(
    [...byLang].flatMap(([lang, group]) =>
      chunk(group, 20).map(async (batch) => {
        try {
          const titles = batch.map((s) => splitWikipediaTag(s.wikipedia!).title);
          const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
          url.search = new URLSearchParams({
            action: "query",
            format: "json",
            formatversion: "2",
            prop: "extracts|pageimages",
            exintro: "1",
            explaintext: "1",
            exsentences: "2",
            exlimit: "max",
            piprop: "thumbnail",
            pithumbsize: "480",
            pilimit: "max",
            redirects: "1",
            titles: titles.join("|"),
          }).toString();
          const data = await fetchJson<WikipediaQuery>("Wikipedia", url);
          const rename = new Map<string, string>();
          for (const r of [...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])]) {
            rename.set(r.from, r.to);
          }
          const resolve = (t: string) => {
            let cur = t;
            for (let i = 0; i < 3 && rename.has(cur); i++) cur = rename.get(cur)!;
            return cur;
          };
          const pages = new Map((data.query?.pages ?? []).map((p) => [p.title, p]));
          batch.forEach((s, i) => {
            const page = pages.get(resolve(titles[i]));
            if (!page || page.missing) return;
            s.description ??= page.extract?.trim() || undefined;
            s.imageUrl ??= page.thumbnail?.source;
            s.url = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replaceAll(" ", "_"))}`;
          });
        } catch (err) {
          console.warn("[wikipedia]", (err as Error).message);
        }
      })
    )
  );

  // 3. Wikimedia Commons: photo from Wikidata P18 for anything still without one.
  const needsImage = out.filter((s) => !s.imageUrl && s.wikidata);
  const fileFor = new Map<Suggestion, string>();
  for (const s of needsImage) {
    const file = entities[s.wikidata!]?.claims?.P18?.[0]?.mainsnak.datavalue?.value;
    if (file) fileFor.set(s, `File:${file}`);
  }
  await Promise.all(
    chunk([...fileFor], 50).map(async (batch) => {
      try {
        const url = new URL("https://commons.wikimedia.org/w/api.php");
        url.search = new URLSearchParams({
          action: "query",
          format: "json",
          formatversion: "2",
          prop: "imageinfo",
          iiprop: "url",
          iiurlwidth: "480",
          titles: batch.map(([, f]) => f).join("|"),
        }).toString();
        const data = await fetchJson<CommonsQuery>("Wikimedia Commons", url);
        const rename = new Map((data.query?.normalized ?? []).map((n) => [n.from, n.to]));
        const pages = new Map((data.query?.pages ?? []).map((p) => [p.title, p]));
        for (const [s, file] of batch) {
          const info = pages.get(rename.get(file) ?? file)?.imageinfo?.[0];
          if (info) s.imageUrl = info.thumburl ?? info.url;
        }
      } catch (err) {
        console.warn("[commons]", (err as Error).message);
      }
    })
  );

  return out;
}
