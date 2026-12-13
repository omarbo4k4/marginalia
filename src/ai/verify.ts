import type { Lang, Piece } from "../types";
import { isGrounded } from "../content/grounding";
import type { AiBridge } from "./bridge";
import type { Candidate } from "./parse";
import { isReputable } from "./reputable";

/** Trust guarantee: a candidate becomes a Piece only if its quote is found
 *  verbatim (after normalization) on the live page. Never throws. */
export async function verifyCandidate(
  c: Candidate,
  lang: Lang,
  bridge: Pick<AiBridge, "fetchUrlText">,
): Promise<Piece | null> {
  if (!isReputable(c.sourceUrl)) return null;
  let pageText: string;
  try {
    pageText = await bridge.fetchUrlText(c.sourceUrl);
  } catch {
    return null;
  }
  if (!isGrounded(c.quote, pageText)) return null;
  let host: string;
  try {
    host = new URL(c.sourceUrl).host;
  } catch {
    return null;
  }
  return {
    id: `${lang}:${c.sourceUrl}`,
    genre: c.genre,
    lang,
    title: c.title,
    text: c.fact,
    sourceName: host,
    sourceUrl: c.sourceUrl,
    sourceExtract: c.fact,
    quote: c.quote,
    origin: "ai",
  };
}
