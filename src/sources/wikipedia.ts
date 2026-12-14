import type { Lang, Piece } from "../types";

/** Host for a Wikipedia language edition. Single source of truth; Task 7's
 *  i18n re-exports this rather than redefining it. */
export function wikiHost(lang: Lang): string {
  return `${lang}.wikipedia.org`;
}

const SOURCE_NAME: Record<Lang, string> = {
  en: "Wikipedia",
  ar: "ويكيبيديا",
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** REST featured-feed URL for a given calendar day (UTC). */
export function featuredUrl(lang: Lang, date: Date): string {
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  return `https://${wikiHost(lang)}/api/rest_v1/feed/featured/${y}/${m}/${d}`;
}

/** Action-API search URL (CORS-enabled via origin=*). */
export function searchUrl(lang: Lang, topic: string): string {
  const q = encodeURIComponent(topic);
  return `https://${wikiHost(lang)}/w/api.php?action=query&list=search&srsearch=${q}&format=json&origin=*`;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function articleUrl(lang: Lang, title: string): string {
  return `https://${wikiHost(lang)}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
}

function piece(
  lang: Lang,
  genre: string,
  title: string,
  extract: string,
  url: string,
): Piece {
  return {
    id: `${lang}:${title}`,
    genre,
    lang,
    title,
    text: extract,
    sourceName: SOURCE_NAME[lang],
    sourceUrl: url,
    sourceExtract: extract,
  };
}

interface FeedArticle {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
}
interface FeaturedFeed {
  tfa?: FeedArticle;
  mostread?: { articles?: FeedArticle[] };
  onthisday?: { text?: string; year?: number; pages?: FeedArticle[] }[];
}

function urlOf(lang: Lang, a: FeedArticle): string {
  return a.content_urls?.desktop?.page ?? articleUrl(lang, a.title ?? "");
}

/** Cap on-this-day fan-out so History does not flood the pool. */
const MAX_ON_THIS_DAY = 4;

/** Map a REST featured feed to pieces: tfa→Featured, onthisday→History,
 *  mostread→Popular. Items with no extract pass through (Task 4 filters). */
export function mapFeatured(json: unknown, lang: Lang): Piece[] {
  const feed = json as FeaturedFeed;
  const out: Piece[] = [];

  if (feed.tfa?.title) {
    out.push(
      piece(lang, "Featured", feed.tfa.title, feed.tfa.extract ?? "", urlOf(lang, feed.tfa)),
    );
  }
  let history = 0;
  for (const ev of feed.onthisday ?? []) {
    if (history >= MAX_ON_THIS_DAY) break;
    const p = ev.pages?.[0];
    if (p?.title) {
      out.push(piece(lang, "History", p.title, p.extract ?? "", urlOf(lang, p)));
      history++;
    }
  }
  for (const a of feed.mostread?.articles ?? []) {
    if (a.title) {
      out.push(piece(lang, "Popular", a.title, a.extract ?? "", urlOf(lang, a)));
    }
  }
  return out;
}

interface SearchResponse {
  query?: { search?: { title?: string; snippet?: string }[] };
}

/** Map an action-API search response to Topic pieces (HTML stripped). */
export function mapSearch(json: unknown, lang: Lang): Piece[] {
  const res = json as SearchResponse;
  const out: Piece[] = [];
  for (const hit of res.query?.search ?? []) {
    if (!hit.title) continue;
    const text = stripHtml(hit.snippet ?? "");
    out.push(piece(lang, "Topic", hit.title, text, articleUrl(lang, hit.title)));
  }
  return out;
}

/** Fetch and map pieces from a URL. `fetchFn` is injectable for tests. */
export async function fetchPieces(
  url: string,
  map: (json: unknown, lang: Lang) => Piece[],
  lang: Lang,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<Piece[]> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Wikipedia fetch failed: ${res.status}`);
  return map(await res.json(), lang);
}
