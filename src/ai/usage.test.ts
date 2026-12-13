import { describe, it, expect } from "vitest";
import type { Storage } from "../store/storage";
import type { Settings } from "../types";
import { usageToday, recordUsage, capReached, estimateCostUSD } from "./usage";

function fake(): Storage {
  const m = new Map<string, unknown>();
  return {
    getJSON<T>(k: string, f: T): T { return m.has(k) ? (m.get(k) as T) : f; },
    setJSON<T>(k: string, v: T): void { m.set(k, v); },
  };
}
const d1 = new Date("2026-12-13T10:00:00Z");
const d2 = new Date("2026-12-14T10:00:00Z");
const u = (i: number, o: number, s: number) => ({ inputTokens: i, outputTokens: o, searches: s });
const withCap = (dailyCap: number) => ({ ai: { dailyCap } }) as unknown as Settings;

describe("usage", () => {
  it("accumulates within a day", () => {
    const s = fake();
    recordUsage(s, u(10, 5, 1), d1);
    recordUsage(s, u(20, 5, 2), d1);
    expect(usageToday(s, d1)).toEqual(u(30, 10, 3));
  });
  it("resets on a new day when recording", () => {
    const s = fake();
    recordUsage(s, u(10, 5, 1), d1);
    recordUsage(s, u(7, 3, 2), d2);
    expect(usageToday(s, d2)).toEqual(u(7, 3, 2));
  });
  it("usageToday zeroes on a new day", () => {
    const s = fake();
    recordUsage(s, u(10, 5, 1), d1);
    expect(usageToday(s, d2)).toEqual(u(0, 0, 0));
  });
  it("capReached at cap; never when 0", () => {
    const s = fake();
    recordUsage(s, u(0, 0, 3), d1);
    expect(capReached(s, withCap(3), d1)).toBe(true);
    expect(capReached(s, withCap(4), d1)).toBe(false);
    expect(capReached(s, withCap(0), d1)).toBe(false);
  });
  it("estimates cost", () => {
    const x = u(20000, 1000, 1);
    expect(Math.abs(estimateCostUSD(x, "haiku") - 0.012)).toBeLessThan(0.01);
    expect(estimateCostUSD(x, "sonnet")).toBeGreaterThan(estimateCostUSD(x, "haiku"));
  });
});
