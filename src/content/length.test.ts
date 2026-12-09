import { describe, expect, test } from "vitest";
import { shape } from "./length";

const six =
  "One sentence here. Two follows it. Three keeps going. Four as well. Five more. Six is last.";

describe("shape", () => {
  test("short returns at most two sentences", () => {
    const out = shape(six, "short");
    expect((out.match(/[.!?؟]/g) ?? []).length).toBeLessThanOrEqual(2);
    expect(six.startsWith(out)).toBe(true);
  });

  test("full of a two-sentence extract returns exactly those two (no padding)", () => {
    const two = "First sentence. Second sentence.";
    expect(shape(two, "full")).toBe(two);
  });

  test("never produces more text than the source", () => {
    expect(shape(six, "full").length).toBeLessThanOrEqual(six.length);
    expect(shape(six, "paragraph").length).toBeLessThanOrEqual(six.length);
  });

  test("never cuts mid-word (ends on a sentence boundary)", () => {
    const out = shape(six, "short");
    expect(/[.!?؟]$/.test(out)).toBe(true);
  });
});
