import { describe, expect, test } from "vitest";
import cliFixture from "./fixtures/cli-result.json";
import apiFixture from "./fixtures/api-result.json";
import { parseApiResult, parseCandidates, parseCliResult } from "./parse";

const good = { title: "T", genre: "g", fact: "f", sourceUrl: "https://e.org", quote: "q" };

describe("parseCandidates", () => {
  test("valid array", () => {
    expect(parseCandidates(JSON.stringify([good]))).toEqual([good]);
  });
  test("fenced with prose", () => {
    expect(parseCandidates("Here:\n```json\n" + JSON.stringify([good]) + "\n```\nDone")).toEqual([good]);
  });
  test("not json", () => {
    expect(parseCandidates("not json")).toEqual([]);
  });
  test("non-array", () => {
    expect(parseCandidates('{"a":1}')).toEqual([]);
  });
  test("skips item missing quote", () => {
    const { quote: _q, ...bad } = good;
    expect(parseCandidates(JSON.stringify([bad, good]))).toEqual([good]);
  });
});

describe("parseCliResult", () => {
  test("inner text and summed usage", () => {
    const r = parseCliResult(JSON.stringify(cliFixture));
    expect(parseCandidates(r.text)).toHaveLength(1);
    expect(r.usage).toEqual({ inputTokens: 2000, outputTokens: 450, searches: 1 });
  });
  test("malformed", () => {
    expect(parseCliResult("nope")).toEqual({ text: "", usage: { inputTokens: 0, outputTokens: 0, searches: 0 } });
  });
});

describe("parseApiResult", () => {
  test("joined text and usage", () => {
    const r = parseApiResult(JSON.stringify(apiFixture));
    expect(parseCandidates(r.text)).toHaveLength(1);
    expect(r.usage).toEqual({ inputTokens: 500, outputTokens: 120, searches: 2 });
  });
  test("malformed", () => {
    expect(parseApiResult("nope").usage.searches).toBe(0);
  });
});
