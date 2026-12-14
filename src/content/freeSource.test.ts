import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { makeFreeSource, SEED_TOPICS } from "./freeSource";

const fx = (n: string) => readFileSync(`src/sources/fixtures/${n}`, "utf8");

function deps(over: Record<string, unknown> = {}) {
  const jsonUrls: string[] = [];
  const rawUrls: string[] = [];
  return {
    jsonUrls,
    rawUrls,
    d: {
      pickTopic: (t: string[]) => t[0],
      fetchJson: async (url: string) => {
        jsonUrls.push(url);
        if (url.includes("wikivoyage")) return JSON.parse(fx(url.includes("ar.") ? "wikivoyage-ar.json" : "wikivoyage-en.json"));
        if (url.includes("wikiquote")) return JSON.parse(fx(url.includes("ar.") ? "wikiquote-ar.json" : "wikiquote-en.json"));
        return JSON.parse(fx("featured-en.json"));
      },
      rawFetch: async (url: string) => {
        rawUrls.push(url);
        if (url.includes("arxiv")) return fx("arxiv.xml");
        if (url.includes("/search")) return fx("met-search.json");
        return fx("met-object.json");
      },
      ...over,
    },
  };
}

const names = (ps: { sourceName: string }[]) => new Set(ps.map((p) => p.sourceName));

describe("makeFreeSource", () => {
  it("seeds both languages", () => {
    expect(SEED_TOPICS.en.length).toBeGreaterThan(5);
    expect(SEED_TOPICS.ar.length).toBeGreaterThan(5);
  });

  it("EN blends wiki + siblings + arXiv + Met", async () => {
    const { d } = deps();
    const ps = await makeFreeSource(d)("en", new Date("2026-01-02"));
    const n = names(ps);
    expect(n.has("Wikipedia")).toBe(true);
    expect(n.has("Wikivoyage")).toBe(true);
    expect(n.has("Wikiquote")).toBe(true);
    expect(n.has("arXiv")).toBe(true);
    expect(n.has("The Met")).toBe(true);
  });

  it("AR never calls arXiv/Met but includes wiki + siblings", async () => {
    const { d, rawUrls } = deps();
    const ps = await makeFreeSource(d)("ar", new Date("2026-01-02"));
    expect(rawUrls).toEqual([]);
    const n = names(ps);
    expect(n.has("arXiv")).toBe(false);
    expect(n.has("The Met")).toBe(false);
    expect(n.size).toBeGreaterThanOrEqual(3);
    expect(ps.every((p) => p.lang === "ar")).toBe(true);
  });

  it("a throwing source does not break the others", async () => {
    const { d } = deps({
      rawFetch: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    const ps = await makeFreeSource(d)("en", new Date("2026-01-02"));
    const n = names(ps);
    expect(n.has("arXiv")).toBe(false);
    expect(n.has("Wikipedia")).toBe(true);
    expect(n.has("Wikivoyage")).toBe(true);
  });
});
