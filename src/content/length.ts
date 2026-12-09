import type { LengthPref } from "../types";

const COUNT: Record<LengthPref, number> = {
  short: 2,
  paragraph: 5,
  full: Infinity,
};

function sentences(text: string): string[] {
  return text.match(/[^.!?؟]+[.!?؟]+|\S[^.!?؟]*$/g) ?? [];
}

/** Shorten a source extract to the preferred length by whole sentences.
 *  Never pads beyond the extract; `full` returns the whole thing. */
export function shape(extract: string, pref: LengthPref): string {
  const trimmed = extract.trim();
  const n = COUNT[pref];
  if (n === Infinity) return trimmed;
  return sentences(trimmed)
    .slice(0, n)
    .map((s) => s.trim())
    .join(" ")
    .trim();
}
