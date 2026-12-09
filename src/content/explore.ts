import type { Lang, Piece, Settings } from "../types";
import { fetchPieces, mapSearch, searchUrl } from "../sources/wikipedia";
import { shape } from "./length";
import { isGrounded } from "./grounding";

export interface ExploreDeps {
  search?: (lang: Lang, topic: string) => Promise<Piece[]>;
}

function defaultSearch(lang: Lang, topic: string): Promise<Piece[]> {
  return fetchPieces(searchUrl(lang, topic), mapSearch, lang);
}

/** Interesting enough for an explicit topic search: a real snippet, not a
 *  list/disambiguation page. (The 120-char serendipity bar does not apply to
 *  a topic the user asked for — search snippets are short by nature.) */
function usable(p: Piece): boolean {
  const t = p.title.toLowerCase();
  if (t.startsWith("list of") || t.includes("(disambiguation)")) return false;
  return p.sourceExtract.trim().length > 0;
}

/** Find up to five real, cited pieces about a topic, in the chosen language,
 *  shaped to the length preference and kept only if grounded. */
export async function explore(
  topic: string,
  settings: Settings,
  deps: ExploreDeps = {},
): Promise<Piece[]> {
  if (!topic.trim()) return [];
  const search = deps.search ?? defaultSearch;
  const hits = await search(settings.lang, topic);
  const out: Piece[] = [];
  for (const p of hits) {
    if (!usable(p)) continue;
    const text = shape(p.sourceExtract, settings.length);
    if (!isGrounded(text, p.sourceExtract)) continue;
    out.push({ ...p, text });
    if (out.length === 5) break;
  }
  return out;
}
