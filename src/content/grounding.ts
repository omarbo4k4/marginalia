function normalize(s: string): string {
  return s
    .normalize("NFC")
    .replace(/…/g, " ")
    .replace(/\.\.\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The displayed text is grounded iff it appears, verbatim after whitespace/
 *  ellipsis normalization, inside the cited source extract. Anything added or
 *  altered breaks containment and the card is discarded upstream. */
export function isGrounded(shown: string, sourceExtract: string): boolean {
  const needle = normalize(shown);
  if (needle.length === 0) return false;
  return normalize(sourceExtract).includes(needle);
}
