import { describe, expect, test } from "vitest";
import voyageAr from "./fixtures/wikivoyage-ar.json";
import voyageEn from "./fixtures/wikivoyage-en.json";
import quoteAr from "./fixtures/wikiquote-ar.json";
import quoteEn from "./fixtures/wikiquote-en.json";
import {
  mapWikiquote,
  mapWikivoyage,
  wikiquoteHost,
  wikiquoteUrl,
  wikivoyageHost,
  wikivoyageUrl,
} from "./wikimedia";

describe("hosts and URLs", () => {
  test("hosts follow the language", () => {
    expect(wikivoyageHost("ar")).toBe("ar.wikivoyage.org");
    expect(wikiquoteHost("en")).toBe("en.wikiquote.org");
  });
  test("search URLs use the right host, extracts, and origin=*", () => {
    const v = wikivoyageUrl("ar", "مراكش");
    expect(v).toContain("https://ar.wikivoyage.org/w/api.php");
    expect(v).toContain("prop=extracts");
    expect(v).toContain("origin=*");
    expect(v).toContain(encodeURIComponent("مراكش"));
    expect(wikiquoteUrl("en", "courage")).toContain("en.wikiquote.org");
  });
});

describe("mapWikivoyage", () => {
  test("EN pieces are Travel with extract and real URL; empties omitted", () => {
    const ps = mapWikivoyage(voyageEn, "en");
    expect(ps.map((p) => p.title)).toEqual(["Kyoto", "Faroe Islands"]);
    const k = ps[0];
    expect(k.genre).toBe("Travel");
    expect(k.lang).toBe("en");
    expect(k.text).toContain("former capital of Japan");
    expect(k.sourceExtract).toBe(k.text);
    expect(k.sourceUrl).toBe("https://en.wikivoyage.org/wiki/Kyoto");
    expect(k.sourceName).toBe("Wikivoyage");
  });
  test("AR pieces point at the ar. host", () => {
    const [p] = mapWikivoyage(voyageAr, "ar");
    expect(p.sourceUrl).toContain("https://ar.wikivoyage.org/wiki/");
    expect(p.genre).toBe("Travel");
    expect(p.lang).toBe("ar");
  });
  test("tolerates garbage input", () => {
    expect(mapWikivoyage({}, "en")).toEqual([]);
    expect(mapWikivoyage(null, "en")).toEqual([]);
  });
});

describe("mapWikiquote", () => {
  test("EN pieces are Quote; blank extracts omitted", () => {
    const ps = mapWikiquote(quoteEn, "en");
    expect(ps.map((p) => p.title)).toEqual(["Maya Angelou", "Courage"]);
    expect(ps[0].genre).toBe("Quote");
    expect(ps[0].sourceUrl).toBe("https://en.wikiquote.org/wiki/Maya_Angelou");
    expect(ps[0].sourceName).toBe("Wikiquote");
  });
  test("AR builds an ar. URL when fullurl is absent", () => {
    const [p] = mapWikiquote(quoteAr, "ar");
    expect(p.sourceUrl).toBe(
      `https://ar.wikiquote.org/wiki/${encodeURIComponent("المتنبي")}`,
    );
    expect(p.lang).toBe("ar");
    expect(p.genre).toBe("Quote");
  });
});
