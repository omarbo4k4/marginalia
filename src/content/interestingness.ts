import type { Piece } from "../types";

const MIN_EXTRACT = 120;

export const GENRE_BASE: Record<string, number> = {
  Featured: 22,
  Quote: 21,
  Travel: 20,
  Science: 20,
  History: 20,
  Art: 19,
  Topic: 18,
  Popular: 18,
};

const INTEREST_BONUS = 100;

/** A piece clears the interestingness bar: a real, substantial extract and
 *  not a list/disambiguation page. */
export function isInteresting(p: Piece): boolean {
  if (p.origin === "ai") return true;
  if (p.sourceExtract.trim().length < MIN_EXTRACT) return false;
  const t = p.title.toLowerCase();
  if (t.startsWith("list of") || t.includes("(disambiguation)")) return false;
  return true;
}

function matchesInterest(p: Piece, interests: string[]): boolean {
  const hay = `${p.genre} ${p.title}`.toLowerCase();
  return interests.some((i) => i && hay.includes(i.toLowerCase()));
}

/** Higher is better. Base by genre, plus a bonus when the piece matches an
 *  interest. With no interests, score depends only on genre. */
export function score(p: Piece, interests: string[]): number {
  const base = GENRE_BASE[p.genre] ?? 15;
  return base + (matchesInterest(p, interests) ? INTEREST_BONUS : 0);
}

export interface PickOpts {
  seen: string[];
  interests: string[];
  weight: boolean;
  rng?: () => number;
}

/** Pick the highest-scoring interesting, unseen piece. Small random tie-break.
 *  `weight:false` ignores interests. Returns undefined if none qualify. */
export function pickBest(pieces: Piece[], opts: PickOpts): Piece | undefined {
  const rng = opts.rng ?? Math.random;
  const seen = new Set(opts.seen);
  const interests = opts.weight ? opts.interests : [];
  const ranked = pieces
    .filter(isInteresting)
    .filter((p) => !seen.has(p.id))
    .map((p) => ({ p, s: score(p, interests) + rng() * 0.5 }))
    .sort((a, b) => b.s - a.s);
  return ranked[0]?.p;
}
