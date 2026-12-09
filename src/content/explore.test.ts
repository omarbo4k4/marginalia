import { describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, type Lang, type Piece } from "../types";
import { explore } from "./explore";

function hit(id: string): Piece {
  const text = "A real, source-backed snippet about " + id + " with enough substance to read.";
  return {
    id,
    genre: "Topic",
    lang: "en",
    title: id,
    text,
    sourceName: "Wikipedia",
    sourceUrl: "https://en.wikipedia.org/wiki/" + id,
    sourceExtract: text,
  };
}

const settings = { ...DEFAULT_SETTINGS };

describe("explore", () => {
  test("returns at most five grounded pieces for a topic", async () => {
    const search = async (_lang: Lang, _topic: string) =>
      ["a", "b", "c", "d", "e", "f", "g"].map(hit);
    const out = await explore("octopus", settings, { search });
    expect(out.length).toBe(5);
    expect(out.every((p) => p.text.length > 0)).toBe(true);
  });

  test("returns nothing for an empty topic", async () => {
    const search = async () => [hit("x")];
    expect(await explore("   ", settings, { search })).toEqual([]);
  });
});
