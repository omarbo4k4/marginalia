import { describe, it, expect } from "vitest";
import { verifyCandidate } from "./verify";
import type { Candidate } from "./parse";

const cand: Candidate = {
  title: "Honey",
  genre: "science",
  fact: "Honey never spoils.",
  sourceUrl: "https://en.wikipedia.org/wiki/Honey",
  quote: "archaeologists found edible honey in tombs",
};
const bridge = (t: string) => ({ fetchUrlText: async () => t });

describe("verifyCandidate", () => {
  it("returns an ai Piece when quote is on the page", async () => {
    const p = await verifyCandidate(cand, "en", bridge("Note: archaeologists found edible honey in tombs, wow."));
    expect(p).not.toBeNull();
    expect(p!.origin).toBe("ai");
    expect(p!.quote).toBe(cand.quote);
    expect(p!.text).toBe(cand.fact);
    expect(p!.sourceExtract).toBe(cand.fact);
    expect(p!.id).toBe("en:" + cand.sourceUrl);
    expect(p!.sourceName).toBe("en.wikipedia.org");
  });
  it("rejects non-reputable url", async () => {
    const c = { ...cand, sourceUrl: "https://random-blog.example.com/x" };
    expect(await verifyCandidate(c, "en", bridge(cand.quote))).toBeNull();
  });
  it("rejects when quote is absent", async () => {
    expect(await verifyCandidate(cand, "en", bridge("nothing relevant"))).toBeNull();
  });
  it("grounds across whitespace differences", async () => {
    const p = await verifyCandidate(cand, "en", bridge("archaeologists   found\n edible\thoney in   tombs"));
    expect(p).not.toBeNull();
  });
  it("returns null when fetch rejects", async () => {
    const b = { fetchUrlText: async () => { throw new Error("boom"); } };
    expect(await verifyCandidate(cand, "en", b)).toBeNull();
  });
});
