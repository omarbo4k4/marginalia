import type { Piece } from "../types";

const DEFAULT_QUERY = "cat:physics.* OR cat:cs.* OR cat:q-bio.* OR cat:astro-ph.*";

/** arXiv Atom query URL. https (not http) because the Rust fetch is https-only;
 *  arXiv serves the same API over https. */
export function arxivUrl(topic?: string): string {
  const t = topic?.trim();
  const query = t ? `all:"${t}"` : DEFAULT_QUERY;
  return `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(query)}&max_results=25&sortBy=submittedDate&sortOrder=descending`;
}

function collapse(s: string | null | undefined): string {
  return (s ?? "").replace(/\s+/g, " ").trim();
}

/** Map an arXiv Atom response to grounded Science pieces. English-only. */
export function mapArxiv(atomXml: string): Piece[] {
  const doc = new DOMParser().parseFromString(atomXml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) return [];
  const out: Piece[] = [];
  for (const entry of Array.from(doc.getElementsByTagName("entry"))) {
    const child = (name: string) => entry.getElementsByTagName(name)[0];
    const title = collapse(child("title")?.textContent);
    const abstract = collapse(child("summary")?.textContent);
    if (!title || !abstract) continue;
    const alt = Array.from(entry.getElementsByTagName("link")).find(
      (l) => l.getAttribute("rel") === "alternate",
    );
    const url = collapse(child("id")?.textContent) || alt?.getAttribute("href") || "";
    if (!url.includes("/abs/")) continue;
    out.push({
      id: `en:arxiv:${url}`,
      genre: "Science",
      lang: "en",
      title,
      text: abstract,
      sourceName: "arXiv",
      sourceUrl: url.replace(/^http:\/\//, "https://"),
      sourceExtract: abstract,
    });
  }
  return out;
}
