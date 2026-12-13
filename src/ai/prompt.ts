import type { Lang } from "../types";

const LANG_NAME: Record<Lang, string> = { en: "English", ar: "Arabic" };

/** Builds the single guarded prompt that makes Claude search the web and return cited candidates. */
export function buildPrompt(
  lang: Lang,
  opts: { interests?: string[]; topic?: string },
  reputable: string[],
): string {
  const language = LANG_NAME[lang];
  const interests = (opts.interests ?? []).filter(Boolean);
  const topic = opts.topic?.trim();

  const task = topic
    ? `Search the live web for surprising, genuinely interesting, TRUE facts about: ${topic}. Stay on that topic.`
    : `Search the live web and find a surprising, genuinely interesting, TRUE fact you choose. Reject the mundane, the well-worn and the merely trivial.`;

  const lines = [
    task,
    ...(interests.length ? [`Lean toward these genres: ${interests.join(", ")}.`] : []),
    `Search and write in ${language}, in plain words.`,
    `Cite ONLY reputable sources: major reference sites, universities, museums, science and history bodies, and established news outlets (for example: ${reputable.join(", ")}). These are examples, not an exhaustive list. Open the page itself; never cite from memory.`,
    ``,
    `Return strict JSON only: a JSON array of objects, no prose, no markdown fence. Each object has exactly these fields:`,
    `- "title": a short title for the fact.`,
    `- "genre": one or two words (e.g. History, Science, Nature).`,
    `- "fact": a plain-language retelling in ${language}, 1 to 3 sentences.`,
    `- "sourceUrl": the real https URL you actually opened.`,
    `- "quote": one or two sentences copied exactly, verbatim, from that opened page, which state the fact, in the page's own language. Never paraphrase or invent it.`,
    ``,
    `If you cannot find a fact that meets every rule, return an empty array [].`,
  ];
  return lines.join("\n");
}
