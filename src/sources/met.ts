import type { Piece } from "../types";

export function metSearchUrl(topic: string): string {
  return `https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q=${encodeURIComponent(topic)}`;
}

export function metObjectUrl(id: number | string): string {
  return `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`;
}

function s(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function sentence(x: string): string {
  return /[.!?]$/.test(x) ? x : `${x}.`;
}

/** Map a Met object to an Art piece. Text is composed only from the Met's own
 *  fields (museum-label style); nothing is added. */
export function mapMetObject(json: unknown): Piece | null {
  const o = (json ?? {}) as Record<string, unknown>;
  const title = s(o.title);
  const medium = s(o.medium);
  if (!title && !medium) return null;
  const artist = s(o.artistDisplayName);
  const cultureDate = [s(o.culture), s(o.objectDate)].filter(Boolean).join(", ");
  const extract = [title, artist, cultureDate, medium].filter(Boolean).map(sentence).join(" ");
  const url = s(o.objectURL);
  if (!url) return null;
  const img = s(o.primaryImageSmall) || s(o.primaryImage);
  return {
    id: `en:met:${o.objectID ?? url}`,
    genre: "Art",
    lang: "en",
    title: title || medium,
    text: extract,
    sourceName: "The Met",
    sourceUrl: url,
    sourceExtract: extract,
    ...(img.startsWith("https://") ? { imageUrl: img } : {}),
  };
}

/** Search the Met, then fetch up to `limit` objects. Uses the injected raw
 *  fetcher (prod: bridge.fetchUrlRaw) so CORS is not involved. */
export async function fetchMetPieces(
  topic: string,
  fetchRaw: (url: string) => Promise<string>,
  limit = 5,
): Promise<Piece[]> {
  const search = JSON.parse(await fetchRaw(metSearchUrl(topic))) as { objectIDs?: number[] | null };
  const ids = (search.objectIDs ?? []).slice(0, limit);
  const out: Piece[] = [];
  for (const id of ids) {
    try {
      const p = mapMetObject(JSON.parse(await fetchRaw(metObjectUrl(id))));
      if (p) out.push(p);
    } catch {
      /* skip unreadable object */
    }
  }
  return out;
}
