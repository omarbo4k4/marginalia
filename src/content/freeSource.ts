import type { Lang, Piece } from "../types";
import { featuredUrl, mapFeatured } from "../sources/wikipedia";
import { mapWikiquote, mapWikivoyage, wikiquoteUrl, wikivoyageUrl } from "../sources/wikimedia";
import { arxivUrl, mapArxiv } from "../sources/arxiv";
import { fetchMetPieces } from "../sources/met";

/** Broad subjects used only to SEED the topic-based sources. The content that
 *  comes back is still real and cited. */
export const SEED_TOPICS: Record<Lang, string[]> = {
  en: [
    "astronomy", "ancient Rome", "the ocean", "classical music", "architecture",
    "volcanoes", "the human brain", "cartography", "mythology", "bridges",
  ],
  ar: [
    "علم الفلك", "روما القديمة", "المحيط", "الموسيقى الكلاسيكية", "العمارة",
    "البراكين", "الدماغ البشري", "رسم الخرائط", "الأساطير", "الجسور",
  ],
};

export interface FreeSourceDeps {
  fetchJson?: (url: string) => Promise<unknown>;
  rawFetch?: (url: string) => Promise<string>;
  pickTopic?: (topics: string[]) => string;
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await globalThis.fetch(url);
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  return res.json();
}

const randomTopic = (topics: string[]) => topics[Math.floor(Math.random() * topics.length)];

async function safe(f: () => Promise<Piece[]>): Promise<Piece[]> {
  try {
    return await f();
  } catch {
    return [];
  }
}

export function makeFreeSource(deps: FreeSourceDeps = {}) {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const rawFetch =
    deps.rawFetch ??
    (async () => {
      throw new Error("no raw fetcher");
    });
  const pickTopic = deps.pickTopic ?? randomTopic;

  return async (lang: Lang, date: Date): Promise<Piece[]> => {
    const topic = pickTopic(SEED_TOPICS[lang]);
    const jobs: Promise<Piece[]>[] = [
      safe(async () => mapFeatured(await fetchJson(featuredUrl(lang, date)), lang)),
      safe(async () => mapWikivoyage(await fetchJson(wikivoyageUrl(lang, topic)), lang)),
      safe(async () => mapWikiquote(await fetchJson(wikiquoteUrl(lang, topic)), lang)),
    ];
    if (lang === "en") {
      jobs.push(safe(async () => mapArxiv(await rawFetch(arxivUrl()))));
      jobs.push(
        safe(async () => {
          const withImage = (await fetchMetPieces(topic, rawFetch, 1)).filter((p) => p.imageUrl);
          return withImage.slice(0, 1);
        }),
      );
    }
    return (await Promise.all(jobs)).flat();
  };
}
