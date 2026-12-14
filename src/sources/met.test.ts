import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fetchMetPieces, mapMetObject, metObjectUrl, metSearchUrl } from "./met";

const read = (f: string) => readFileSync(join(process.cwd(), "src/sources/fixtures", f), "utf8");
const obj = JSON.parse(read("met-object.json"));

describe("met urls", () => {
  it("builds search and object urls", () => {
    expect(metSearchUrl("van gogh")).toBe(
      "https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q=van%20gogh",
    );
    expect(metObjectUrl(436535)).toBe(
      "https://collectionapi.metmuseum.org/public/collection/v1/objects/436535",
    );
  });
});

describe("mapMetObject", () => {
  it("maps only the Met's own fields", () => {
    const p = mapMetObject(obj)!;
    expect(p.genre).toBe("Art");
    expect(p.lang).toBe("en");
    expect(p.sourceName).toBe("The Met");
    expect(p.sourceUrl).toBe(obj.objectURL);
    expect(p.imageUrl).toBe(obj.primaryImageSmall);
    expect(p.sourceExtract).toBe("Wheat Field with Cypresses. Vincent van Gogh. 1889. Oil on canvas.");
    expect(p.text).toBe(p.sourceExtract);
  });
  it("joins culture and date, falls back to primaryImage", () => {
    const p = mapMetObject({ ...obj, culture: "Dutch", primaryImageSmall: "" })!;
    expect(p.sourceExtract).toBe("Wheat Field with Cypresses. Vincent van Gogh. Dutch, 1889. Oil on canvas.");
    expect(p.imageUrl).toBe(obj.primaryImage);
  });
  it("only keeps https image urls", () => {
    const http = mapMetObject({ ...obj, primaryImageSmall: "http://images.metmuseum.org/a.jpg", primaryImage: "http://images.metmuseum.org/b.jpg" })!;
    expect(http.imageUrl).toBeUndefined();
    const https = mapMetObject({ ...obj, primaryImageSmall: "https://images.metmuseum.org/a.jpg" })!;
    expect(https.imageUrl).toBe("https://images.metmuseum.org/a.jpg");
  });
  it("returns null without title and medium", () => {
    expect(mapMetObject({ ...obj, title: "", medium: "" })).toBeNull();
    expect(mapMetObject({})).toBeNull();
  });
});

describe("fetchMetPieces", () => {
  it("searches then fetches objects via the raw fetcher", async () => {
    const urls: string[] = [];
    const raw = async (u: string) => {
      urls.push(u);
      return u.includes("/search") ? read("met-search.json") : read("met-object.json");
    };
    const ps = await fetchMetPieces("gogh", raw, 1);
    expect(urls[0]).toBe(metSearchUrl("gogh"));
    expect(urls[1]).toBe(metObjectUrl(436535));
    expect(ps).toHaveLength(1);
  });
});
