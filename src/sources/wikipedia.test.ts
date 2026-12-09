import { describe, expect, test } from "vitest";
import featuredEn from "./fixtures/featured-en.json";
import searchEn from "./fixtures/search-en.json";
import { featuredUrl, mapFeatured, mapSearch, searchUrl } from "./wikipedia";

describe("mapFeatured", () => {
  const pieces = mapFeatured(featuredEn, "en");

  test("maps the featured article with genre Featured and a source URL", () => {
    const tfa = pieces.find((p) => p.title === "Blue whale");
    expect(tfa).toBeDefined();
    expect(tfa!.genre).toBe("Featured");
    expect(tfa!.text.length).toBeGreaterThan(0);
    expect(tfa!.sourceUrl).toBe("https://en.wikipedia.org/wiki/Blue_whale");
    expect(tfa!.lang).toBe("en");
  });

  test("maps an on-this-day item with genre History", () => {
    const hist = pieces.find((p) => p.title === "Eiffel Tower");
    expect(hist!.genre).toBe("History");
    expect(hist!.text).toContain("radiotelegraph antenna");
  });

  test("maps a most-read item with genre Popular", () => {
    const pop = pieces.find((p) => p.title === "Octopus");
    expect(pop!.genre).toBe("Popular");
  });

  test("passes through an item with an empty extract (Task 4 filters it)", () => {
    const stub = pieces.find((p) => p.title === "Placeholder stub");
    expect(stub).toBeDefined();
    expect(stub!.text).toBe("");
  });
});

describe("URL builders", () => {
  test("featuredUrl uses the Arabic host and a zero-padded date", () => {
    const url = featuredUrl("ar", new Date(Date.UTC(2026, 11, 9)));
    expect(url).toContain("ar.wikipedia.org");
    expect(url).toContain("2026/12/09");
  });

  test("searchUrl targets the chosen language and encodes the topic", () => {
    const url = searchUrl("en", "Ottoman Empire");
    expect(url).toContain("en.wikipedia.org");
    expect(url).toContain("Ottoman%20Empire");
    expect(url).toContain("origin=*");
  });
});

describe("mapSearch", () => {
  const pieces = mapSearch(searchEn, "en");

  test("maps search hits to Topic pieces with HTML stripped from text", () => {
    expect(pieces).toHaveLength(2);
    expect(pieces[0].genre).toBe("Topic");
    expect(pieces[0].text).not.toContain("<span");
    expect(pieces[0].text).toContain("Ottoman");
    expect(pieces[0].sourceUrl).toContain("/wiki/Ottoman_Empire");
  });
});
