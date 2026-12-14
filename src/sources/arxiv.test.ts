import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { arxivUrl, mapArxiv } from "./arxiv";

const xml = readFileSync(join(process.cwd(), "src/sources/fixtures/arxiv.xml"), "utf8");

describe("arxivUrl", () => {
  it("uses a default query when no topic", () => {
    const u = arxivUrl();
    expect(u).toContain("export.arxiv.org/api/query?search_query=");
    expect(u).toContain("max_results=");
  });
  it("encodes the topic", () => {
    expect(arxivUrl("black holes")).toContain("all%3A%22black%20holes%22");
  });
});

describe("mapArxiv", () => {
  it("maps entries to grounded Science pieces", () => {
    const ps = mapArxiv(xml);
    expect(ps).toHaveLength(2);
    expect(ps[0].genre).toBe("Science");
    expect(ps[0].lang).toBe("en");
    expect(ps[0].title).toBe("Quantum Transport in Graphene Nanoribbons");
    expect(ps[0].sourceExtract).toBe(
      "We study electron transport in graphene nanoribbons and find that conductance is quantized in steps of two conductance quanta.",
    );
    expect(ps[0].sourceUrl).toBe("https://arxiv.org/abs/2401.00001v1");
    expect(ps[0].sourceName).toBe("arXiv");
  });
  it("omits entries without an abstract", () => {
    const bad = xml.replace(/<summary>[^<]*<\/summary>/, "<summary>  </summary>");
    expect(mapArxiv(bad)).toHaveLength(1);
  });
  it("returns [] for malformed xml", () => {
    expect(mapArxiv("not xml <<<")).toEqual([]);
  });
});
