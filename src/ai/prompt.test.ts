import { describe, it, expect } from "vitest";
import { buildPrompt } from "./prompt";

const rep = ["wikipedia.org", "nasa.gov"];

describe("buildPrompt", () => {
  it("names Arabic for ar and English for en", () => {
    expect(buildPrompt("ar", {}, rep)).toContain("Arabic");
    const en = buildPrompt("en", {}, rep);
    expect(en).toContain("English");
    expect(en).not.toContain("Arabic");
  });
  it("demands strict JSON with the exact fields", () => {
    const p = buildPrompt("en", {}, rep);
    expect(p).toMatch(/strict JSON/i);
    expect(p).toMatch(/no markdown/i);
    for (const f of ["title", "genre", "fact", "sourceUrl", "quote"]) expect(p).toContain(f);
  });
  it("requires verbatim quote and reputable sources, with examples", () => {
    const p = buildPrompt("en", {}, rep);
    expect(p).toMatch(/verbatim/i);
    expect(p).toMatch(/reputable/i);
    expect(p).toContain("wikipedia.org");
    expect(p).toContain("nasa.gov");
  });
  it("includes interest genres only when non-empty", () => {
    expect(buildPrompt("en", { interests: ["History"] }, rep)).toContain("History");
    expect(buildPrompt("en", { interests: [] }, rep)).not.toMatch(/lean toward/i);
  });
  it("uses the topic when given, else asks for something surprising", () => {
    const t = buildPrompt("en", { topic: "octopuses" }, rep);
    expect(t).toContain("octopuses");
    expect(t).not.toMatch(/surprising fact you choose/i);
    expect(buildPrompt("en", {}, rep)).toMatch(/surprising/i);
  });
});
