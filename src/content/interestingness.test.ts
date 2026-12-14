import { describe, expect, test } from "vitest";
import type { Piece } from "../types";
import { GENRE_BASE, isInteresting, minExtractFor, pickBest, score } from "./interestingness";

const long =
  "This is a comfortably long and substantive extract that clears the minimum length bar for an interesting piece, with several clauses and real detail.";

function make(id: string, genre: string, title: string, extract = long): Piece {
  return {
    id,
    genre,
    lang: "en",
    title,
    text: extract,
    sourceName: "Wikipedia",
    sourceUrl: "https://en.wikipedia.org/wiki/" + title,
    sourceExtract: extract,
  };
}

describe("isInteresting", () => {
  test("accepts a short AI piece (pre-vetted)", () => {
    expect(isInteresting({ ...make("a1", "Popular", "Short", "x".repeat(40)), origin: "ai" })).toBe(true);
  });
  test("still rejects a short piece without origin", () => {
    expect(isInteresting(make("a2", "Popular", "Short", "x".repeat(40)))).toBe(false);
  });
  test("AI origin wins over list-of title", () => {
    expect(isInteresting({ ...make("a3", "Popular", "List of rivers"), origin: "ai" })).toBe(true);
  });
  test("rejects an empty extract", () => {
    expect(isInteresting(make("1", "Popular", "Stub", ""))).toBe(false);
  });
  test("rejects a too-short extract", () => {
    expect(isInteresting(make("2", "Popular", "Tiny", "Just a few words."))).toBe(false);
  });
  test("rejects list / disambiguation titles", () => {
    expect(isInteresting(make("3", "Popular", "List of rivers"))).toBe(false);
    expect(isInteresting(make("4", "Popular", "Mercury (disambiguation)"))).toBe(false);
  });
  test("accepts a healthy piece", () => {
    expect(isInteresting(make("5", "History", "Rome"))).toBe(true);
  });
});

describe("minExtractFor / genre-aware floor", () => {
  test("floors per genre", () => {
    expect(minExtractFor("Art")).toBe(40);
    expect(minExtractFor("Quote")).toBe(70);
    expect(minExtractFor("History")).toBe(120);
  });
  test("a 66-char Art label passes; the same text as History does not", () => {
    const label = "Wheat Field with Cypresses. Vincent van Gogh. 1889. Oil on canvas.";
    expect(isInteresting(make("m", "Art", "Wheat", label))).toBe(true);
    expect(isInteresting(make("m2", "History", "Wheat", label))).toBe(false);
  });
  test("an 82-char Quote passes, a 30-char Quote does not", () => {
    expect(isInteresting(make("q", "Quote", "Author", "x".repeat(82)))).toBe(true);
    expect(isInteresting(make("q2", "Quote", "Author", "x".repeat(30)))).toBe(false);
  });
  test("Art still rejects list titles", () => {
    expect(isInteresting(make("l", "Art", "List of paintings", "x".repeat(66)))).toBe(false);
  });
});

describe("score / pickBest", () => {
  const pA = make("a", "Topic", "Cats");
  const pB = make("b", "Topic", "Rome");

  test("an interest match raises the score", () => {
    expect(score(pB, ["Rome"])).toBeGreaterThan(score(pA, ["Rome"]));
  });
  test("with no interests, equal-genre pieces score equally", () => {
    expect(score(pB, [])).toBe(score(pA, []));
  });
  test("weighted pickBest prefers the interest match", () => {
    const best = pickBest([pA, pB], { seen: [], interests: ["Rome"], weight: true });
    expect(best?.id).toBe("b");
  });
  test("returns undefined when every candidate is already seen", () => {
    const best = pickBest([pA, pB], { seen: ["a", "b"], interests: [], weight: false });
    expect(best).toBeUndefined();
  });
});

describe("GENRE_BASE", () => {
  test("History is not strictly the highest genre", () => {
    const others = Object.entries(GENRE_BASE).filter(([g]) => g !== "History");
    expect(others.some(([, v]) => v >= GENRE_BASE.History)).toBe(true);
  });
  test("includes the new genres", () => {
    for (const g of ["Quote", "Travel", "Science", "Art"]) {
      expect(GENRE_BASE[g]).toBeGreaterThan(0);
    }
  });
});
