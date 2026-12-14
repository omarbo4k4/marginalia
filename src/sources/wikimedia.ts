import type { Lang, Piece } from "../types";

/** Wikimedia sibling sources: Wikivoyage (travel) and Wikiquote (quotes).
 *  Both have Arabic editions and share the MediaWiki Action API, so one
 *  search request returns prose extracts and canonical URLs together. */

export function wikivoyageHost(lang: Lang): string {
  return `${lang}.wikivoyage.org`;
}

export function wikiquoteHost(lang: Lang): string {
  return `${lang}.wikiquote.org`;
}

const VOYAGE_NAME: Record<Lang, string> = { en: "Wikivoyage", ar: "ويكي السفر" };
const QUOTE_NAME: Record<Lang, string> = { en: "Wikiquote", ar: "ويكيقتباس" };

/** Action-API search URL returning intro plain-text extracts + page URLs
 *  (CORS-enabled via origin=*). */
function searchWithExtractsUrl(host: string, topic: string): string {
  const q = encodeURIComponent(topic);
  return (
    `https://${host}/w/api.php?action=query&generator=search&gsrsearch=${q}` +
    `&gsrlimit=10&gsrnamespace=0&prop=extracts%7Cinfo&exintro=1&explaintext=1` +
    `&exlimit=max&inprop=url&format=json&formatversion=2&origin=*`
  );
}

export function wikivoyageUrl(lang: Lang, topic: string): string {
  return searchWithExtractsUrl(wikivoyageHost(lang), topic);
}

export function wikiquoteUrl(lang: Lang, topic: string): string {
  return searchWithExtractsUrl(wikiquoteHost(lang), topic);
}

interface ExtractPage {
  title?: string;
  extract?: string;
  fullurl?: string;
}
interface ExtractResponse {
  query?: { pages?: ExtractPage[] | Record<string, ExtractPage> };
}

function articleUrl(host: string, title: string): string {
  return `https://${host}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
}

function mapExtracts(
  json: unknown,
  lang: Lang,
  genre: string,
  host: string,
  sourceName: string,
): Piece[] {
  const pages = (json as ExtractResponse | null)?.query?.pages;
  if (!pages) return [];
  const list = Array.isArray(pages) ? pages : Object.values(pages);
  const out: Piece[] = [];
  for (const p of list) {
    const title = p.title?.trim();
    const extract = p.extract?.replace(/\s+/g, " ").trim();
    if (!title || !extract) continue; // never fabricate text
    out.push({
      id: `${lang}:${host}:${title}`,
      genre,
      lang,
      title,
      text: extract,
      sourceName,
      sourceUrl: p.fullurl ?? articleUrl(host, title),
      sourceExtract: extract,
    });
  }
  return out;
}

/** Map a Wikivoyage search+extracts response to Travel pieces. */
export function mapWikivoyage(json: unknown, lang: Lang): Piece[] {
  return mapExtracts(json, lang, "Travel", wikivoyageHost(lang), VOYAGE_NAME[lang]);
}

/** Map a Wikiquote search+extracts response to Quote pieces. */
export function mapWikiquote(json: unknown, lang: Lang): Piece[] {
  return mapExtracts(json, lang, "Quote", wikiquoteHost(lang), QUOTE_NAME[lang]);
}
